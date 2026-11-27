/**
 * حساب أيام الدواء — دوال صافية بلا قاعدة بيانات (تُستخدم في السيرفر والمتصفح).
 *
 *   الاستهلاك اليومي = الجرعة × المرات يومياً
 *   أيام الدواء      = الوحدات ÷ الاستهلاك اليومي
 */

/** وحدات محتوى العبوة */
export const PACK_UNITS = ["حبة", "كبسولة", "وحدة", "مل", "بخة", "قطرة", "ظرف", "لصقة", "أمبول", "قلم"] as const;

/** خيارات عدد المرات يومياً */
export const TIMES_PER_DAY = [
  { value: 1, label: "مرة يومياً" },
  { value: 2, label: "مرتين يومياً" },
  { value: 3, label: "3 مرات يومياً" },
  { value: 4, label: "4 مرات يومياً" },
] as const;

export type DoseFields = { doseAmount: number | null; timesPerDay: number | null; asNeeded: boolean };

export function dailyUse(m: DoseFields): number | null {
  if (m.asNeeded || !m.doseAmount || !m.timesPerDay) return null;
  const v = m.doseAmount * m.timesPerDay;
  return v > 0 ? v : null;
}

/** عدد الأيام التي تكفيها كمية من الوحدات */
export function daysFor(units: number | null | undefined, daily: number | null): number | null {
  if (!units || !daily) return null;
  return Math.floor(units / daily);
}

/** نص الجرعة للعرض: «1 حبة × مرتين يومياً» */
export function doseText(m: DoseFields, unit: string | null) {
  if (m.asNeeded) return m.doseAmount ? `${fmt(m.doseAmount)} ${unit ?? ""} عند الحاجة` : "عند الحاجة";
  if (!m.doseAmount || !m.timesPerDay) return null;
  const times = TIMES_PER_DAY.find((t) => t.value === m.timesPerDay)?.label ?? `${m.timesPerDay} مرات يومياً`;
  return `${fmt(m.doseAmount)} ${unit ?? ""} × ${times}`;
}

export function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}
