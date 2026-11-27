"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PACK_UNITS, recomputeForMedication } from "@/lib/supply";
import { deleteImage, saveImage } from "@/lib/uploads";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (v: string) => (v === "" ? null : v);
const packSizeOf = (v: string) => {
  const n = Number(v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(",", "."));
  return v && Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : null;
};

export async function saveMedication(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const id = str(fd, "id");
  const tradeName = str(fd, "tradeName");
  if (!tradeName) return { error: "اكتب الاسم التجاري للدواء" };

  let imageUrl: string | null = null;
  try {
    imageUrl = await saveImage(fd.get("image"), "medications");
  } catch (e) {
    return { error: (e as Error).message };
  }

  const data = {
    tradeName,
    scientificName: opt(str(fd, "scientificName")),
    strength: opt(str(fd, "strength")),
    form: opt(str(fd, "form")),
    notes: opt(str(fd, "notes")),
    packSize: packSizeOf(str(fd, "packSize")),
    packUnit: (PACK_UNITS as readonly string[]).includes(str(fd, "packUnit")) ? str(fd, "packUnit") : null,
  };

  if (id) {
    const old = await db.medication.findUnique({ where: { id }, select: { imageUrl: true } });
    await db.medication.update({ where: { id }, data: { ...data, ...(imageUrl ? { imageUrl } : {}) } });
    if (imageUrl) await deleteImage(old?.imageUrl);
    // محتوى العبوة يغيّر أيام الدواء عند كل مريض يأخذه
    await recomputeForMedication(id);
    revalidatePath("/medications");
    redirect("/medications");
  }
  await db.medication.create({ data: { ...data, imageUrl } });
  revalidatePath("/medications");
  return { ok: `تمت إضافة ${tradeName}` };
}

export async function deleteMedication(fd: FormData) {
  await requireUser();
  const id = str(fd, "id");
  const used = await db.patientMedication.count({ where: { medicationId: id } });
  if (used > 0) {
    // دواء مستخدم: نخفيه بدلاً من حذفه
    await db.medication.update({ where: { id }, data: { active: false } });
  } else {
    const m = await db.medication.delete({ where: { id } });
    await deleteImage(m.imageUrl);
  }
  revalidatePath("/medications");
  redirect("/medications");
}

export async function restoreMedication(fd: FormData) {
  await requireUser();
  await db.medication.update({ where: { id: str(fd, "id") }, data: { active: true } });
  revalidatePath("/medications");
}
