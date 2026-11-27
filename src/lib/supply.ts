import { db } from "./db";
import { addDays } from "./format";
import { dailyUse, daysFor } from "./supply-math";

export { PACK_UNITS, TIMES_PER_DAY, dailyUse, daysFor, doseText, fmt } from "./supply-math";

/**
 * حساب أيام كل دواء وموعد الاستلام القادم للمريض.
 *
 *   أيام الدواء = الوحدات المصروفة ÷ (الجرعة × المرات يومياً)
 *   نفاد الدواء = تاريخ آخر صرف لهذا الدواء + أيامه
 *   الاستلام القادم = أقرب دواء ينفد (أدوية «عند الحاجة» لا تُحسب)
 *
 * الدواء الذي لا تكفي بياناته للحساب يأخذ الحساب القديم: آخر صرف للمريض + مدة الصرف.
 */

export type SupplyMed = {
  medicationId: string;
  doseAmount: number | null;
  timesPerDay: number | null;
  asNeeded: boolean;
  defaultPacks: number | null;
  medication: { packSize: number | null; packUnit: string | null };
};

export type LastItem = { dispensedAt: Date; units: number | null; packs: number };

export type MedSupply = {
  /** الاستهلاك اليومي بالوحدات (null = غير معروف أو عند الحاجة) */
  dailyUse: number | null;
  /** عدد الأيام التي تكفيها الكمية المعتادة */
  daysPerDefault: number | null;
  /** آخر صرف لهذا الدواء */
  lastAt: Date | null;
  /** أيام آخر كمية مصروفة */
  daysLastSupply: number | null;
  /** تاريخ نفاد الدواء */
  runsOutAt: Date | null;
  /** لماذا لا يمكن الحساب */
  missing: ("dose" | "times" | "pack")[];
};

export function medSupply(m: SupplyMed, last?: LastItem | null): MedSupply {
  const daily = dailyUse(m);
  const missing: MedSupply["missing"] = [];
  if (!m.asNeeded) {
    if (!m.doseAmount) missing.push("dose");
    if (!m.timesPerDay) missing.push("times");
    if (!m.medication.packSize) missing.push("pack");
  }
  const packUnits = m.medication.packSize ? (m.defaultPacks ?? 1) * m.medication.packSize : null;
  const daysLastSupply = last ? daysFor(last.units, daily) : null;
  return {
    dailyUse: daily,
    daysPerDefault: daysFor(packUnits, daily),
    lastAt: last?.dispensedAt ?? null,
    daysLastSupply,
    runsOutAt: last && daysLastSupply !== null ? addDays(last.dispensedAt, daysLastSupply) : null,
    missing,
  };
}

/** آخر صرف لكل دواء عند المريض (من بنود الصرف) */
export async function lastItemsFor(patientId: string): Promise<Map<string, LastItem>> {
  const items = await db.dispensingItem.findMany({
    where: { dispensing: { patientId }, medicationId: { not: null } },
    include: { dispensing: { select: { dispensedAt: true } } },
    orderBy: { dispensing: { dispensedAt: "desc" } },
  });
  const map = new Map<string, LastItem>();
  for (const it of items) {
    if (!map.has(it.medicationId!)) map.set(it.medicationId!, { dispensedAt: it.dispensing.dispensedAt, units: it.units, packs: it.packs });
  }
  return map;
}

/** موعد الاستلام القادم = أقرب دواء ينفد، مع الرجوع للحساب القديم للأدوية غير المحسوبة */
export function computeNextRefill(
  patient: { lastDispensedAt: Date | null; refillIntervalDays: number },
  meds: SupplyMed[],
  last: Map<string, LastItem>,
): Date | null {
  if (!patient.lastDispensedAt) return null;
  const fallback = addDays(patient.lastDispensedAt, patient.refillIntervalDays);
  const regular = meds.filter((m) => !m.asNeeded);
  if (regular.length === 0) return fallback;

  const dates: Date[] = [];
  for (const m of regular) {
    const s = medSupply(m, last.get(m.medicationId));
    dates.push(s.runsOutAt ?? fallback);
  }
  return new Date(Math.min(...dates.map((d) => d.getTime())));
}

const supplyInclude = { medications: { include: { medication: { select: { packSize: true, packUnit: true } } } } } as const;

/** يعيد حساب وتخزين موعد الاستلام القادم للمريض — الطريقة الوحيدة لكتابة nextRefillAt */
export async function recomputeNextRefill(patientId: string): Promise<Date | null> {
  const [patient, last] = await Promise.all([
    db.patient.findUnique({ where: { id: patientId }, include: supplyInclude }),
    lastItemsFor(patientId),
  ]);
  if (!patient) return null;
  const next = computeNextRefill(patient, patient.medications, last);
  await db.patient.update({ where: { id: patientId }, data: { nextRefillAt: next } });
  return next;
}

/** عند تعديل محتوى عبوة دواء: يعيد حساب كل المرضى الذين يأخذونه */
export async function recomputeForMedication(medicationId: string) {
  const rows = await db.patientMedication.findMany({ where: { medicationId }, select: { patientId: true } });
  for (const { patientId } of rows) await recomputeNextRefill(patientId);
}

