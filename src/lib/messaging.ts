import { db } from "./db";
import type { MessageSource } from "@/generated/prisma/client";
import { addDays, startOfLocalDay } from "./format";
import { getSettings, type AppSettings } from "./settings";
import { renderTemplate } from "./template";
import { createProvider, type WebhookEvent } from "./whatsapp";

const OPT_OUT_WORDS = ["ايقاف", "إيقاف", "توقف", "الغاء", "إلغاء", "stop", "unsubscribe"];
const OPT_IN_WORDS = ["اشتراك", "تفعيل", "start"];

export function isOptOutText(text: string) {
  const t = text.trim().toLowerCase();
  return OPT_OUT_WORDS.some((w) => t === w || t.startsWith(w + " "));
}

/** عدد رسائل الـ API المرسلة اليوم (لحد الإرسال اليومي) */
export async function sentTodayCount() {
  return db.message.count({
    where: {
      channel: "API",
      sentAt: { gte: startOfLocalDay() },
      status: { in: ["SENT", "DELIVERED", "READ"] },
    },
  });
}

/** إرسال رسالة واحدة (موجودة في قاعدة البيانات) عبر المزود الحالي */
export async function deliverMessage(messageId: string, settings?: AppSettings) {
  const s = settings ?? (await getSettings());
  // حجز الرسالة بشكل ذرّي حتى لا تُرسل مرتين
  const claimed = await db.message.updateMany({
    where: { id: messageId, status: "QUEUED" },
    data: { status: "SENDING", attempts: { increment: 1 } },
  });
  if (claimed.count !== 1) return { ok: false as const, error: "الرسالة ليست في الانتظار" };

  const msg = await db.message.findUniqueOrThrow({ where: { id: messageId }, include: { patient: true } });

  if (msg.patient && !msg.patient.whatsappOptIn) {
    await db.message.update({ where: { id: msg.id }, data: { status: "CANCELLED", error: "المريض ألغى الاشتراك في الرسائل" } });
    return { ok: false as const, error: "المريض ألغى الاشتراك في الرسائل" };
  }

  const provider = createProvider(s);
  const result = await provider.sendText(msg.phone, msg.body);

  if (result.ok) {
    await db.message.update({
      where: { id: msg.id },
      data: { status: "SENT", sentAt: new Date(), provider: provider.name, providerMessageId: result.providerMessageId, error: null },
    });
    return result;
  }

  const retry = result.retryable && msg.attempts < 3;
  await db.message.update({
    where: { id: msg.id },
    data: {
      status: retry ? "QUEUED" : "FAILED",
      provider: provider.name,
      error: result.error,
      scheduledFor: retry ? new Date(Date.now() + msg.attempts * 5 * 60000) : msg.scheduledFor,
    },
  });
  return result;
}

/** إرسال فوري من الواجهة (يتجاوز الفاصل الزمني ونافذة الإرسال، لكن يحترم الحد اليومي) */
export async function sendDirect(input: {
  patientId?: string | null;
  phone: string;
  body: string;
  source?: MessageSource;
  createdById?: string | null;
}) {
  const s = await getSettings();
  if ((await sentTodayCount()) >= s.dailyLimit) {
    return { ok: false as const, error: `تم الوصول للحد اليومي (${s.dailyLimit} رسالة)` };
  }
  const msg = await db.message.create({
    data: {
      patientId: input.patientId ?? null,
      phone: input.phone,
      body: input.body,
      channel: "API",
      source: input.source ?? "DIRECT",
      createdById: input.createdById ?? null,
    },
  });
  return deliverMessage(msg.id, s);
}

/** تسجيل رسالة أُرسلت يدوياً عبر رابط wa.me */
export async function recordManualMessage(input: {
  patientId?: string | null;
  phone: string;
  body: string;
  source?: MessageSource;
  createdById?: string | null;
}) {
  return db.message.create({
    data: {
      patientId: input.patientId ?? null,
      phone: input.phone,
      body: input.body,
      channel: "MANUAL",
      source: input.source ?? "DIRECT",
      status: "MANUAL",
      sentAt: new Date(),
      createdById: input.createdById ?? null,
    },
  });
}

/** المرضى المستحقون لتذكير الاستلام حتى تاريخ معيّن ولم يُرسل لهم تذكير بعد آخر صرف */
export async function getDueReminders(until: Date) {
  const patients = await db.patient.findMany({
    where: {
      active: true,
      refillReminderEnabled: true,
      whatsappOptIn: true,
      whatsapp: { not: null },
      lastDispensedAt: { not: null },
    },
    include: {
      medications: { include: { medication: { select: { tradeName: true } } } },
      messages: { where: { source: "REMINDER" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });
  const tooOld = addDays(new Date(), -10);
  return patients
    .map((p) => {
      // نفس موعد الاستلام المعروض في الشاشات (أقرب دواء ينفد)
      const dueAt = p.nextRefillAt ?? addDays(p.lastDispensedAt!, p.refillIntervalDays);
      const remindAt = addDays(dueAt, -p.reminderDaysBefore);
      return { patient: p, dueAt, remindAt };
    })
    .filter(({ patient, dueAt, remindAt }) => {
      if (remindAt > until || dueAt < tooOld) return false;
      const last = patient.messages[0]?.createdAt;
      return !last || last < patient.lastDispensedAt!;
    })
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}

export function renderForPatient(
  body: string,
  patient: Parameters<typeof renderTemplate>[1]["patient"],
  s: Pick<AppSettings, "pharmacyName" | "pharmacyPhone">,
) {
  return renderTemplate(body, { patient, pharmacyName: s.pharmacyName, pharmacyPhone: s.pharmacyPhone });
}

/** معالجة إشعارات المزود: حالة التسليم + طلبات إيقاف الرسائل */
export async function handleWebhookEvents(events: WebhookEvent[]) {
  const rank = { SENT: 1, DELIVERED: 2, READ: 3, FAILED: 0 } as const;
  for (const ev of events) {
    if (ev.type === "status") {
      const msg = await db.message.findFirst({ where: { providerMessageId: ev.providerMessageId } });
      if (!msg) continue;
      const current = rank[msg.status as keyof typeof rank] ?? 0;
      if (ev.status === "FAILED" || rank[ev.status] > current) {
        await db.message.update({
          where: { id: msg.id },
          data: { status: ev.status, error: ev.status === "FAILED" ? ev.error ?? "فشل التسليم" : msg.error },
        });
      }
    } else if (ev.type === "incoming") {
      const text = ev.text.trim().toLowerCase();
      if (isOptOutText(text)) {
        await db.patient.updateMany({ where: { whatsapp: ev.phone }, data: { whatsappOptIn: false, whatsappOptOutAt: new Date() } });
        await db.message.updateMany({
          where: { phone: ev.phone, status: "QUEUED" },
          data: { status: "CANCELLED", error: "المريض طلب إيقاف الرسائل" },
        });
      } else if (OPT_IN_WORDS.includes(text)) {
        await db.patient.updateMany({ where: { whatsapp: ev.phone }, data: { whatsappOptIn: true, whatsappOptOutAt: null } });
      }
    }
  }
}
