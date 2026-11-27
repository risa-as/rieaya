"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/action-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordManualMessage, sendDirect } from "@/lib/messaging";
import { errorSummary } from "@/lib/message-errors";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function patientPhone(patientId: string) {
  const p = await db.patient.findUnique({ where: { id: patientId }, select: { whatsapp: true, whatsappOptIn: true } });
  if (!p?.whatsapp) throw new Error("لا يوجد رقم واتساب لهذا المريض");
  return p;
}

/** إرسال فوري عبر مزود الـ API */
export async function sendViaApi(input: { patientId: string; body: string; source?: "DIRECT" | "REMINDER" }): Promise<ActionState> {
  const user = await requireUser();
  try {
    if (!input.body.trim()) return { error: "اكتب نص الرسالة" };
    const p = await patientPhone(input.patientId);
    if (!p.whatsappOptIn) return { error: "المريض ألغى الاشتراك في الرسائل" };
    const r = await sendDirect({ patientId: input.patientId, phone: p.whatsapp!, body: input.body.trim(), source: input.source, createdById: user.id });
    revalidatePath("/messages");
    revalidatePath(`/patients/${input.patientId}`);
    revalidatePath("/messages/manual");
    return r.ok ? { ok: "تم إرسال الرسالة ✅" } : { error: errorSummary(r.error) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** تسجيل أن الرسالة أُرسلت يدوياً عبر واتساب */
export async function recordManual(input: { patientId: string; body: string; source?: "DIRECT" | "REMINDER" }): Promise<ActionState> {
  const user = await requireUser();
  try {
    const p = await patientPhone(input.patientId);
    await recordManualMessage({ patientId: input.patientId, phone: p.whatsapp!, body: input.body, source: input.source, createdById: user.id });
    revalidatePath("/messages");
    revalidatePath(`/patients/${input.patientId}`);
    revalidatePath("/messages/manual");
    return { ok: "تم تسجيل الرسالة اليدوية" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function cancelMessage(fd: FormData) {
  await requireUser();
  await db.message.updateMany({ where: { id: str(fd, "id"), status: "QUEUED" }, data: { status: "CANCELLED", error: "ألغيت يدوياً" } });
  revalidatePath("/messages");
}

export async function retryMessage(fd: FormData) {
  await requireUser();
  await db.message.updateMany({
    where: { id: str(fd, "id"), status: "FAILED", channel: "API" },
    data: { status: "QUEUED", attempts: 0, scheduledFor: new Date(), error: null },
  });
  revalidatePath("/messages");
}

export async function cancelAllQueued() {
  await requireUser();
  await db.message.updateMany({ where: { status: "QUEUED" }, data: { status: "CANCELLED", error: "ألغيت يدوياً" } });
  revalidatePath("/messages");
}

// ============ الحملات الجماعية ============

export async function createCampaign(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const title = str(fd, "title");
  const body = str(fd, "body");
  const when = str(fd, "when");
  const scheduledAt = when === "now" ? new Date() : new Date(str(fd, "scheduledAt"));
  const picked = fd.getAll("diseases").map(String);
  const known = new Set((await db.disease.findMany({ select: { name: true } })).map((d) => d.name));
  const diseases = picked.filter((d) => known.has(d));
  const excludedPatientIds = [...new Set(fd.getAll("exclude").map(String).filter(Boolean))];
  if (!title) return { error: "اكتب عنواناً للحملة" };
  if (!body) return { error: "اكتب نص الرسالة" };
  if (isNaN(scheduledAt.getTime())) return { error: "حدد وقت الإرسال" };
  const recipients = await db.patient.count({
    where: {
      active: true,
      whatsappOptIn: true,
      whatsapp: { not: null },
      ...(diseases.length ? { diseases: { hasSome: diseases } } : {}),
      ...(excludedPatientIds.length ? { id: { notIn: excludedPatientIds } } : {}),
    },
  });
  if (recipients === 0) return { error: "لا يوجد مستلمون: حدد مريضاً واحداً على الأقل" };
  await db.campaign.create({ data: { title, body, scheduledAt, diseases, excludedPatientIds, createdById: user.id } });
  revalidatePath("/messages/campaigns");
  return { ok: when === "now" ? "تم إنشاء الحملة وستبدأ خلال دقيقة" : "تمت جدولة الحملة" };
}

export async function cancelCampaign(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  await db.$transaction([
    db.campaign.updateMany({ where: { id, status: { in: ["SCHEDULED", "RUNNING"] } }, data: { status: "CANCELLED" } }),
    db.message.updateMany({ where: { campaignId: id, status: "QUEUED" }, data: { status: "CANCELLED", error: "ألغيت الحملة" } }),
  ]);
  revalidatePath("/messages/campaigns");
}

// ============ القوالب ============

export async function saveTemplate(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const body = str(fd, "body");
  const category = str(fd, "category") as "REMINDER" | "GENERAL" | "MARKETING";
  if (!name || !body) return { error: "اكتب اسم القالب ونصه" };
  if (!["REMINDER", "GENERAL", "MARKETING"].includes(category)) return { error: "نوع غير صحيح" };
  if (id) await db.messageTemplate.update({ where: { id }, data: { name, body, category } });
  else await db.messageTemplate.create({ data: { name, body, category } });
  revalidatePath("/messages/templates");
  return { ok: "تم حفظ القالب" };
}

export async function deleteTemplate(fd: FormData) {
  await requireUser();
  await db.messageTemplate.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/messages/templates");
}
