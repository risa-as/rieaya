"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/action-form";
import { requireAdmin, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { nextCardNumber } from "@/lib/settings";
import { recomputeNextRefill } from "@/lib/supply";
import { deleteImage, saveImage } from "@/lib/uploads";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (v: string) => (v === "" ? null : v);
/** رقم موجب من النموذج (يقبل الأرقام العربية والفاصلة) أو null */
const pos = (fd: FormData, k: string, max: number): number | null => {
  const raw = str(fd, k).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace("٫", ".").replace(",", ".");
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
};

const patientSchema = z.object({
  fullName: z.string().min(3, "اكتب اسم المريض الكامل"),
  gender: z.enum(["ذكر", "أنثى"], { error: "اختر جنس المريض (ذكر أو أنثى)" }),
  birthYear: z.number().int().min(1900).max(2100).nullable(),
  refillIntervalDays: z.number().int().min(1).max(365),
  reminderDaysBefore: z.number().int().min(0).max(30),
});

export async function savePatient(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const id = str(fd, "id");

  const parsed = patientSchema.safeParse({
    fullName: str(fd, "fullName"),
    gender: str(fd, "gender"),
    birthYear: str(fd, "birthYear") ? Number(str(fd, "birthYear")) : null,
    refillIntervalDays: Number(str(fd, "refillIntervalDays") || 30),
    reminderDaysBefore: Number(str(fd, "reminderDaysBefore") || 3),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const phoneRaw = str(fd, "phone");
  // رقم الهاتف هو نفسه رقم الواتساب
  const whatsappRaw = phoneRaw;
  const whatsapp = normalizePhone(whatsappRaw);
  if (whatsappRaw && !whatsapp) return { error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07xxxxxxxxx" };

  let photoUrl: string | null = null;
  try {
    photoUrl = await saveImage(fd.get("photo"), "patients");
  } catch (e) {
    return { error: (e as Error).message };
  }

  const data = {
    ...parsed.data,
    phone: opt(phoneRaw),
    whatsapp,
    diseases: fd.getAll("diseases").map(String).filter(Boolean),
    notes: opt(str(fd, "notes")),
    whatsappOptIn: fd.get("whatsappOptIn") === "on",
    refillReminderEnabled: fd.get("refillReminderEnabled") === "on",
  };

  let patientId = id;
  if (id) {
    const old = await db.patient.findUnique({ where: { id }, select: { photoUrl: true, whatsappOptIn: true } });
    if (!old) return { error: "المريض غير موجود" };
    await db.patient.update({
      where: { id },
      data: {
        ...data,
        ...(photoUrl ? { photoUrl } : {}),
        ...(old.whatsappOptIn && !data.whatsappOptIn ? { whatsappOptOutAt: new Date() } : {}),
      },
    });
    if (photoUrl) await deleteImage(old.photoUrl);
    // مدة الصرف هي الاحتياط للأدوية غير المحسوبة
    await recomputeNextRefill(id);
  } else {
    const created = await db.patient.create({ data: { ...data, photoUrl, cardNumber: await nextCardNumber() } });
    patientId = created.id;
  }
  revalidatePath("/patients");
  redirect(`/patients/${patientId}`);
}

export async function deletePatient(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const p = await db.patient.delete({ where: { id } });
  await deleteImage(p.photoUrl);
  revalidatePath("/patients");
  redirect("/patients");
}

export async function addPatientMedication(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const patientId = str(fd, "patientId");
  const medicationId = str(fd, "medicationId");
  if (!medicationId) return { error: "اختر الدواء" };
  const asNeeded = fd.get("asNeeded") === "on";
  const timesPerDay = asNeeded ? null : pos(fd, "timesPerDay", 24);
  const data = {
    doseAmount: pos(fd, "doseAmount", 1000),
    timesPerDay: timesPerDay ? Math.round(timesPerDay) : null,
    asNeeded,
    defaultPacks: pos(fd, "defaultPacks", 100),
    notes: opt(str(fd, "notes")),
  };
  const existed = await db.patientMedication.findUnique({ where: { patientId_medicationId: { patientId, medicationId } }, select: { id: true } });
  await db.patientMedication.upsert({
    where: { patientId_medicationId: { patientId, medicationId } },
    create: { patientId, medicationId, ...data },
    update: data,
  });
  await recomputeNextRefill(patientId);
  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { ok: existed ? "تم تحديث الدواء" : "تمت إضافة الدواء" };
}

export async function removePatientMedication(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  const pm = await db.patientMedication.delete({ where: { id } });
  await recomputeNextRefill(pm.patientId);
  revalidatePath(`/patients/${pm.patientId}`);
  revalidatePath("/patients");
}

/**
 * تسجيل صرف.
 * - بدون اختيار (زر «تسجيل صرف» السريع): كل أدوية المريض المنتظمة بكمياتها المعتادة.
 * - mode=custom: الأدوية المحددة فقط (pm) وبالكميات المكتوبة (packs_<medicationId>).
 */
export async function dispenseAction(fd: FormData) {
  const user = await requireUser();
  const patientId = str(fd, "patientId");
  const custom = str(fd, "mode") === "custom";
  const meds = await db.patientMedication.findMany({
    where: { patientId },
    include: { medication: { select: { packSize: true } } },
  });

  const picked = custom ? new Set(fd.getAll("pm").map(String)) : null;
  const items = meds
    .filter((m) => (picked ? picked.has(m.medicationId) : !m.asNeeded))
    .map((m) => {
      const packs = (custom ? pos(fd, `packs_${m.medicationId}`, 100) : null) ?? m.defaultPacks ?? 1;
      return { medicationId: m.medicationId, packs, units: m.medication.packSize ? packs * m.medication.packSize : null };
    });
  if (custom && items.length === 0) return;

  const now = new Date();
  await db.$transaction([
    db.dispensing.create({
      data: { patientId, userId: user.id, dispensedAt: now, notes: opt(str(fd, "notes")), items: { create: items } },
    }),
    db.patient.update({ where: { id: patientId }, data: { lastDispensedAt: now } }),
  ]);
  await recomputeNextRefill(patientId);
  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  revalidatePath("/");
}

export async function undoDispensing(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  // حذف الصرف يحذف بنوده تلقائياً، فيعود «آخر صرف» لكل دواء لما قبله
  const d = await db.dispensing.delete({ where: { id } });
  const last = await db.dispensing.findFirst({ where: { patientId: d.patientId }, orderBy: { dispensedAt: "desc" } });
  await db.patient.update({ where: { id: d.patientId }, data: { lastDispensedAt: last?.dispensedAt ?? null } });
  await recomputeNextRefill(d.patientId);
  revalidatePath(`/patients/${d.patientId}`);
  revalidatePath("/patients");
}

export async function addSchedule(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const patientId = str(fd, "patientId");
  const body = str(fd, "body");
  const at = new Date(str(fd, "nextRunAt"));
  const repeat = str(fd, "repeat") as "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
  if (!body) return { error: "اكتب نص الرسالة" };
  if (isNaN(at.getTime())) return { error: "حدد وقت الإرسال" };
  if (!["NONE", "DAILY", "WEEKLY", "MONTHLY"].includes(repeat)) return { error: "نوع التكرار غير صحيح" };
  await db.patientSchedule.create({ data: { patientId, body, nextRunAt: at, repeat } });
  revalidatePath(`/patients/${patientId}`);
  return { ok: "تمت جدولة الرسالة" };
}

export async function deleteSchedule(fd: FormData) {
  await requireUser();
  const s = await db.patientSchedule.delete({ where: { id: str(fd, "id") } });
  revalidatePath(`/patients/${s.patientId}`);
}
