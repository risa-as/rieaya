"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/action-form";
import { requireAdmin, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanDiseaseName, COLOR_KEYS, nextColor, type DiseaseColor } from "@/lib/diseases";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function refresh() {
  revalidatePath("/settings");
  revalidatePath("/patients", "layout");
  revalidatePath("/messages/campaigns");
}

/**
 * إضافة مرض — متاحة لكل المستخدمين (تُستدعى من نموذج المريض أو الإعدادات).
 * إذا كان المرض موجوداً ومخفياً يُعاد إظهاره بدل التكرار.
 */
export async function quickAddDisease(name: string): Promise<{ ok: true; name: string; color: string } | { ok: false; error: string }> {
  await requireUser();
  const clean = cleanDiseaseName(name);
  if (clean.length < 2) return { ok: false, error: "اكتب اسم المرض (حرفان على الأقل)" };

  const existing = await db.disease.findFirst({ where: { name: { equals: clean, mode: "insensitive" } } });
  if (existing) {
    if (!existing.active) await db.disease.update({ where: { id: existing.id }, data: { active: true } });
    refresh();
    return { ok: true, name: existing.name, color: existing.color };
  }

  const last = await db.disease.aggregate({ _max: { sortOrder: true } });
  const d = await db.disease.create({ data: { name: clean, color: await nextColor(), sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  refresh();
  return { ok: true, name: d.name, color: d.color };
}

export async function addDiseaseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const res = await quickAddDisease(str(fd, "name"));
  return res.ok ? { ok: `تمت إضافة «${res.name}»` } : { error: res.error };
}

/** تعديل الاسم واللون — يُحدَّث الاسم عند كل المرضى والحملات */
export async function updateDiseaseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(fd, "id");
  const name = cleanDiseaseName(str(fd, "name"));
  const color = str(fd, "color") as DiseaseColor;
  if (name.length < 2) return { error: "اكتب اسم المرض" };
  if (!COLOR_KEYS.includes(color)) return { error: "لون غير معروف" };

  const current = await db.disease.findUnique({ where: { id } });
  if (!current) return { error: "المرض غير موجود" };
  const clash = await db.disease.findFirst({ where: { id: { not: id }, name: { equals: name, mode: "insensitive" } } });
  if (clash) return { error: `يوجد مرض باسم «${clash.name}» مسبقاً` };

  if (name !== current.name) {
    await db.$transaction([
      db.disease.update({ where: { id }, data: { name, color } }),
      db.$executeRaw`UPDATE "Patient" SET "diseases" = array_replace("diseases", ${current.name}, ${name}) WHERE ${current.name} = ANY("diseases")`,
      db.$executeRaw`UPDATE "Campaign" SET "diseases" = array_replace("diseases", ${current.name}, ${name}) WHERE ${current.name} = ANY("diseases")`,
    ]);
  } else {
    await db.disease.update({ where: { id }, data: { color } });
  }
  refresh();
  return { ok: "تم الحفظ" };
}

/** إخفاء/إظهار — المرض المخفي لا يظهر في نموذج الإضافة لكنه يبقى عند مرضاه */
export async function toggleDiseaseAction(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const d = await db.disease.findUnique({ where: { id } });
  if (d) await db.disease.update({ where: { id }, data: { active: !d.active } });
  refresh();
}

/** حذف نهائي — مسموح فقط إذا لم يكن المرض مستخدماً عند أي مريض */
export async function deleteDiseaseAction(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const d = await db.disease.findUnique({ where: { id } });
  if (!d) return;
  const used = await db.patient.count({ where: { diseases: { has: d.name } } });
  if (used > 0) {
    await db.disease.update({ where: { id }, data: { active: false } });
  } else {
    await db.disease.delete({ where: { id } });
  }
  refresh();
}

/** تحريك للأعلى/الأسفل في الترتيب */
export async function moveDiseaseAction(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const list = await db.disease.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
  const i = list.findIndex((d) => d.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((d, k) => db.disease.update({ where: { id: d.id }, data: { sortOrder: k + 1 } })));
  refresh();
}
