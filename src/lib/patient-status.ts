import { addDays, startOfLocalDay } from "./format";

/** حالة الاستلام للمريض — تُستخدم لترتيب قائمة المرضى وتلوينها */
export type RefillState = "overdue" | "today" | "soon" | "ok" | "new";

export type RefillInfo = {
  state: RefillState;
  dueAt: Date | null;
  /** عدد الأيام حتى موعد الاستلام (سالب = متأخر) */
  days: number | null;
};

const DAY = 86400000;

/** الأيام التي تُعتبر «قريبة» */
export const SOON_DAYS = 7;

export function refillInfo(
  p: { lastDispensedAt: Date | null; refillIntervalDays: number; nextRefillAt?: Date | null },
  now = new Date(),
): RefillInfo {
  if (!p.lastDispensedAt) return { state: "new", dueAt: null, days: null };
  // nextRefillAt يحسبه lib/supply.ts (أقرب دواء ينفد)؛ الحساب القديم احتياط فقط
  const dueAt = p.nextRefillAt ?? addDays(p.lastDispensedAt, p.refillIntervalDays);
  const days = Math.round((startOfLocalDay(dueAt).getTime() - startOfLocalDay(now).getTime()) / DAY);
  const state: RefillState = days < 0 ? "overdue" : days === 0 ? "today" : days <= SOON_DAYS ? "soon" : "ok";
  return { state, dueAt, days };
}

/** ترتيب الأولوية: الأكثر إلحاحاً أولاً */
export const STATE_PRIORITY: Record<RefillState, number> = { overdue: 0, today: 1, soon: 2, new: 3, ok: 4 };

export function refillLabel({ state, days }: RefillInfo): string {
  switch (state) {
    case "overdue":
      return days === -1 ? "متأخر يوماً" : `متأخر ${-days!} ${-days! <= 10 ? "أيام" : "يوماً"}`;
    case "today":
      return "مستحق اليوم";
    case "soon":
      return days === 1 ? "غداً" : `بعد ${days} ${days! <= 10 ? "أيام" : "يوماً"}`;
    case "ok":
      return `بعد ${days} يوماً`;
    case "new":
      return "لم يُصرف بعد";
  }
}

export const STATE_STYLES: Record<RefillState, { badge: string; dot: string }> = {
  overdue: { badge: "bg-red-50 text-red-700 ring-red-200", dot: "bg-red-500" },
  today: { badge: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  soon: { badge: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  ok: { badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  new: { badge: "bg-gray-100 text-gray-600 ring-gray-200", dot: "bg-gray-400" },
};

export type Missing = { label: string; fix: string; href: string };

/** ما الذي ينقص ملف المريض، مع رابط لإكماله */
export function missingData(p: { id: string; whatsapp: string | null; gender: string | null; _count: { medications: number } }): Missing[] {
  const list: Missing[] = [];
  if (p._count.medications === 0) list.push({ label: "لم تُضف أدوية", fix: "إضافة الأدوية", href: `/patients/${p.id}#medications` });
  if (!p.whatsapp) list.push({ label: "لا يوجد رقم واتساب", fix: "إضافة الرقم", href: `/patients/${p.id}/edit` });
  if (!p.gender) list.push({ label: "الجنس غير محدد", fix: "تحديد الجنس", href: `/patients/${p.id}/edit` });
  return list;
}
