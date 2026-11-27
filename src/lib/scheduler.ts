import { db } from "./db";
import { addDays, localHour } from "./format";
import { deliverMessage, getDueReminders, renderForPatient, sentTodayCount } from "./messaging";
import { getSettings, type AppSettings } from "./settings";
import { createProvider } from "./whatsapp";

/**
 * محرك الجدولة:
 *  1) يحوّل الحملات الجماعية المستحقة إلى رسائل في الطابور
 *  2) ينفّذ الرسائل الخاصة المجدولة لكل مريض (مع التكرار)
 *  3) يضيف تذكيرات الاستلام الشهرية (إذا كان الوضع "آلي")
 *  4) يرسل رسالة واحدة من الطابور مع احترام: الفاصل العشوائي، الحد اليومي، ونافذة الساعات
 */

const log = (...args: unknown[]) => console.log("[scheduler]", ...args);

function nextRun(date: Date, repeat: string): Date | null {
  const d = new Date(date);
  switch (repeat) {
    case "DAILY":
      return addDays(d, 1);
    case "WEEKLY":
      return addDays(d, 7);
    case "MONTHLY":
      d.setMonth(d.getMonth() + 1);
      return d;
    default:
      return null;
  }
}

const patientInclude = { medications: { include: { medication: { select: { tradeName: true } } } } } as const;

async function expandCampaigns(s: AppSettings) {
  const due = await db.campaign.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } } });
  for (const c of due) {
    const claimed = await db.campaign.updateMany({ where: { id: c.id, status: "SCHEDULED" }, data: { status: "RUNNING" } });
    if (claimed.count !== 1) continue;
    const patients = await db.patient.findMany({
      where: {
        active: true,
        whatsappOptIn: true,
        whatsapp: { not: null },
        ...(c.diseases.length ? { diseases: { hasSome: c.diseases } } : {}),
        ...(c.excludedPatientIds.length ? { id: { notIn: c.excludedPatientIds } } : {}),
      },
      include: patientInclude,
    });
    await db.message.createMany({
      data: patients.map((p) => ({
        patientId: p.id,
        phone: p.whatsapp!,
        body: renderForPatient(c.body, p, s),
        source: "CAMPAIGN" as const,
        campaignId: c.id,
        createdById: c.createdById,
      })),
    });
    await db.campaign.update({ where: { id: c.id }, data: { totalCount: patients.length } });
    log(`campaign "${c.title}" queued ${patients.length} messages`);
  }

  // إغلاق الحملات المنتهية
  const running = await db.campaign.findMany({ where: { status: "RUNNING" }, select: { id: true } });
  for (const c of running) {
    const pending = await db.message.count({ where: { campaignId: c.id, status: { in: ["QUEUED", "SENDING"] } } });
    if (pending === 0) await db.campaign.update({ where: { id: c.id }, data: { status: "COMPLETED" } });
  }
}

async function runPatientSchedules(s: AppSettings) {
  const due = await db.patientSchedule.findMany({
    where: { active: true, nextRunAt: { lte: new Date() } },
    include: { patient: { include: patientInclude } },
  });
  for (const sch of due) {
    const next = nextRun(sch.nextRunAt, sch.repeat);
    const claimed = await db.patientSchedule.updateMany({
      where: { id: sch.id, nextRunAt: sch.nextRunAt, active: true },
      data: { lastRunAt: new Date(), ...(next ? { nextRunAt: next } : { active: false }) },
    });
    if (claimed.count !== 1) continue;
    const p = sch.patient;
    if (!p.whatsapp || !p.whatsappOptIn || !p.active) continue;
    await db.message.create({
      data: { patientId: p.id, phone: p.whatsapp, body: renderForPatient(sch.body, p, s), source: "SCHEDULE", scheduleId: sch.id },
    });
  }
}

async function queueRefillReminders(s: AppSettings) {
  if (s.reminderMode !== "auto") return;
  const due = await getDueReminders(new Date());
  for (const { patient } of due) {
    await db.message.create({
      data: {
        patientId: patient.id,
        phone: patient.whatsapp!,
        body: renderForPatient(s.reminderTemplate, patient, s),
        source: "REMINDER",
      },
    });
  }
  if (due.length) log(`queued ${due.length} refill reminders`);
}

/** ترجع سبب عدم الإرسال الآن (أو null إذا مسموح) */
export async function sendBlockReason(s: AppSettings): Promise<string | null> {
  const provider = createProvider(s);
  if (!provider.isConfigured()) return "المزود غير مُعد";
  const hour = localHour();
  if (hour < s.sendWindowStart || hour >= s.sendWindowEnd) return `خارج ساعات الإرسال (${s.sendWindowStart}:00 - ${s.sendWindowEnd}:00)`;
  if ((await sentTodayCount()) >= s.dailyLimit) return `تم الوصول للحد اليومي (${s.dailyLimit})`;
  return null;
}

async function processQueue(s: AppSettings) {
  // استرجاع الرسائل العالقة (مثلاً بعد إعادة تشغيل السيرفر)
  await db.message.updateMany({
    where: { status: "SENDING", updatedAt: { lt: new Date(Date.now() - 5 * 60000) } },
    data: { status: "QUEUED" },
  });

  if (await sendBlockReason(s)) return false;

  // فاصل عشوائي بين الرسائل لحماية الرقم من الحظر
  const last = await db.message.findFirst({
    where: { channel: "API", sentAt: { not: null } },
    orderBy: { sentAt: "desc" },
    select: { sentAt: true },
  });
  const min = Math.max(1, s.sendMinDelaySeconds);
  const max = Math.max(min, s.sendMaxDelaySeconds);
  const gap = (min + Math.random() * (max - min)) * 1000;
  if (last?.sentAt && Date.now() - last.sentAt.getTime() < gap) return false;

  const next = await db.message.findFirst({
    where: { status: "QUEUED", channel: "API", scheduledFor: { lte: new Date() } },
    orderBy: { scheduledFor: "asc" },
    select: { id: true },
  });
  if (!next) return false;
  const result = await deliverMessage(next.id, s);
  if (!result.ok) log("send failed:", result.error);
  return true;
}

let planning = false;
let sending = false;

/** مرحلة التخطيط (كل دقيقة) */
export async function planTick() {
  if (planning) return;
  planning = true;
  try {
    const s = await getSettings();
    await expandCampaigns(s);
    await runPatientSchedules(s);
    await queueRefillReminders(s);
  } catch (e) {
    log("plan error", e);
  } finally {
    planning = false;
  }
}

/** مرحلة الإرسال (كل بضع ثوانٍ) */
export async function sendTick() {
  if (sending) return false;
  sending = true;
  try {
    return await processQueue(await getSettings());
  } catch (e) {
    log("send error", e);
    return false;
  } finally {
    sending = false;
  }
}

/** تشغيل المجدول بشكل مستمر داخل نفس العملية */
export function startScheduler() {
  const g = globalThis as unknown as { __schedulerStarted?: boolean };
  if (g.__schedulerStarted) return;
  g.__schedulerStarted = true;
  log("started");
  void planTick();
  setInterval(() => void planTick(), 60_000);
  setInterval(() => void sendTick(), 5_000);
}

/** للمهام الخارجية (cron): تخطيط ثم إرسال ما يسمح به الوقت */
export async function runOnce(maxMs = 50_000) {
  await planTick();
  const started = Date.now();
  let sent = 0;
  while (Date.now() - started < maxMs) {
    if (await sendTick()) sent++;
    else await new Promise((r) => setTimeout(r, 3000));
    const s = await getSettings();
    if (await sendBlockReason(s)) break;
    const pending = await db.message.count({ where: { status: "QUEUED", channel: "API", scheduledFor: { lte: new Date() } } });
    if (!pending) break;
  }
  return { sent };
}
