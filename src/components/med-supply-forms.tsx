"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addPatientMedication, dispenseAction } from "@/app/actions/patients";
import { daysText } from "@/lib/format";
import { dailyUse, daysFor, fmt, TIMES_PER_DAY } from "@/lib/supply-math";
import { ActionForm, SubmitButton } from "./action-form";
import { Select } from "./select";

export type MedOption = { id: string; tradeName: string; strength: string | null; packSize: number | null; packUnit: string | null };

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/* ====================== نموذج جرعة الدواء ====================== */

/**
 * إضافة دواء للمريض أو تعديل جرعته، مع حساب حيّ لعدد الأيام.
 * fixedMedicationId: عند التعديل يكون الدواء ثابتاً.
 */
export function MedDoseForm({
  patientId,
  meds,
  fixedMedicationId,
  defaults,
  submitLabel = "إضافة الدواء",
}: {
  patientId: string;
  meds: MedOption[];
  fixedMedicationId?: string;
  defaults?: { doseAmount: number | null; timesPerDay: number | null; asNeeded: boolean; defaultPacks: number | null; notes: string | null };
  submitLabel?: string;
}) {
  const [medId, setMedId] = useState(fixedMedicationId ?? "");
  const [dose, setDose] = useState(defaults?.doseAmount ? String(defaults.doseAmount) : "1");
  const [times, setTimes] = useState(defaults?.timesPerDay ?? 1);
  const [asNeeded, setAsNeeded] = useState(defaults?.asNeeded ?? false);
  const [packs, setPacks] = useState(defaults?.defaultPacks ? String(defaults.defaultPacks) : "1");

  const med = meds.find((m) => m.id === medId);
  const unit = med?.packUnit ?? "حبة";
  const calc = useMemo(() => {
    const daily = dailyUse({ doseAmount: Number(dose) || null, timesPerDay: times, asNeeded });
    const units = med?.packSize ? (Number(packs) || 0) * med.packSize : null;
    return { daily, units, days: daysFor(units, daily) };
  }, [dose, times, asNeeded, packs, med]);

  return (
    <ActionForm action={addPatientMedication} resetOnSuccess={!fixedMedicationId} className="@container space-y-4">
      <input type="hidden" name="patientId" value={patientId} />
      {fixedMedicationId ? (
        <input type="hidden" name="medicationId" value={fixedMedicationId} />
      ) : (
        <div>
          <label className="label" htmlFor={`med-${patientId}`}>الدواء</label>
          <Select
            id={`med-${patientId}`}
            name="medicationId"
            required
            searchable
            value={medId}
            onChange={setMedId}
            placeholder="اختر من مكتبة الأدوية..."
            title="اختر الدواء"
            options={meds.map((m) => ({
              value: m.id,
              label: [m.tradeName, m.strength].filter(Boolean).join(" "),
              hint: m.packSize ? `العبوة: ${m.packSize} ${m.packUnit ?? ""}` : "محتوى العبوة غير مسجّل",
            }))}
          />
        </div>
      )}

      {/* عند الحاجة */}
      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold text-gray-700">
        <input type="checkbox" name="asNeeded" checked={asNeeded} onChange={(e) => setAsNeeded(e.target.checked)} className="h-4 w-4 accent-brand-600" />
        يُستخدم عند الحاجة فقط (مسكّن، بخاخ إسعافي...) — لا تُحسب له أيام
      </label>

      <div className="grid gap-3 @lg:grid-cols-2 @2xl:grid-cols-[150px_1fr_150px]">
        <div>
          <label className="label">الجرعة الواحدة</label>
          <div className="flex h-11 items-center rounded-lg border border-gray-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
            <input name="doseAmount" type="number" min={0.25} step="any" inputMode="decimal" dir="ltr" value={dose} onChange={(e) => setDose(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
            <span className="pe-3 text-xs font-bold text-gray-400">{unit}</span>
          </div>
        </div>

        <div className={`@lg:order-last @lg:col-span-2 @2xl:order-none @2xl:col-span-1 ${asNeeded ? "pointer-events-none opacity-40" : ""}`}>
          <span className="label">عدد المرات</span>
          <div className="grid h-11 grid-cols-4 gap-1 rounded-lg bg-gray-100 p-1">
            {TIMES_PER_DAY.map((t) => (
              <label key={t.value} className="cursor-pointer">
                <input type="radio" name="timesPerDay" value={t.value} checked={times === t.value} onChange={() => setTimes(t.value)} className="peer sr-only" />
                <span className="flex h-full items-center justify-center whitespace-nowrap rounded-md px-1 text-xs font-bold text-gray-500 transition peer-checked:bg-white peer-checked:text-brand-700 peer-checked:shadow-sm">
                  {t.value === 1 ? "مرة" : t.value === 2 ? "مرتين" : `${t.value} مرات`}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="label">العبوات في كل صرف</label>
          <div className="flex h-11 items-center rounded-lg border border-gray-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
            <input name="defaultPacks" type="number" min={0.5} step="any" inputMode="decimal" dir="ltr" value={packs} onChange={(e) => setPacks(e.target.value)} className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
            <span className="pe-3 text-xs font-bold text-gray-400">عبوة</span>
          </div>
        </div>
      </div>

      {/* النتيجة */}
      {med && (
        <div
          className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3.5 py-2.5 text-sm ${
            calc.days !== null ? "bg-brand-50 text-brand-900 ring-1 ring-inset ring-brand-100" : "bg-gray-50 text-gray-600 ring-1 ring-inset ring-gray-200"
          }`}
        >
          {asNeeded ? (
            <span className="font-semibold">دواء عند الحاجة: لا يؤثر على موعد الاستلام.</span>
          ) : !med.packSize ? (
            <span className="font-semibold">
              محتوى عبوة هذا الدواء غير مسجّل.{" "}
              <Link href={`/medications/${med.id}/edit`} className="font-bold text-brand-700 underline-offset-4 hover:underline">أضفه في مكتبة الأدوية ←</Link>
            </span>
          ) : (
            <>
              <span>
                يومياً: <b>{calc.daily ? `${fmt(calc.daily)} ${unit}` : "—"}</b>
              </span>
              <span>
                الكمية: <b>{calc.units ? `${fmt(calc.units)} ${unit}` : "—"}</b>
              </span>
              <span className="ms-auto text-base font-extrabold">
                {calc.days !== null ? `تكفي ${daysText(calc.days)}` : "أكمل الجرعة"}
              </span>
            </>
          )}
        </div>
      )}

      <div>
        <label className="label">ملاحظات (اختياري)</label>
        <input name="notes" className="input" placeholder="بعد الأكل، قبل النوم..." defaultValue={defaults?.notes ?? ""} />
      </div>

      <SubmitButton className="btn-primary h-10">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}

/* ====================== صرف مخصص ====================== */

export type DispenseRow = {
  medicationId: string;
  tradeName: string;
  packUnit: string | null;
  packSize: number | null;
  daily: number | null;
  defaultPacks: number | null;
  asNeeded: boolean;
  /** صُرف اليوم بالفعل (لا يُحدَّد افتراضياً في الصرف الإضافي) */
  dispensedToday?: boolean;
};

/** اختيار الأدوية والكميات المصروفة الآن (للصرف الجزئي) */
export function CustomDispense({ patientId, rows }: { patientId: string; rows: DispenseRow[] }) {
  const initial = (r: DispenseRow) => ({ on: !r.asNeeded && !r.dispensedToday, packs: String(r.defaultPacks ?? 1) });
  const [saved, setState] = useState<Record<string, { on: boolean; packs: string }>>(() =>
    Object.fromEntries(rows.map((r) => [r.medicationId, initial(r)])),
  );
  // دواء أُضيف بعد فتح الصفحة لا يملك حالة محفوظة بعد: نستخدم قيمته الافتراضية
  const state: Record<string, { on: boolean; packs: string }> = Object.fromEntries(
    rows.map((r) => [r.medicationId, saved[r.medicationId] ?? initial(r)]),
  );
  const chosen = rows.filter((r) => state[r.medicationId]?.on);

  return (
    <form action={dispenseAction} className="space-y-2">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="mode" value="custom" />
      <ul className="space-y-1.5">
        {rows.map((r) => {
          const s = state[r.medicationId];
          const days = daysFor(r.packSize ? (Number(s.packs) || 0) * r.packSize : null, r.daily);
          return (
            <li key={r.medicationId} className={`flex items-center gap-2 rounded-lg p-2 ring-1 ring-inset transition ${s.on ? "bg-white ring-brand-200" : "bg-gray-50 ring-gray-200"}`}>
              <input
                type="checkbox"
                name="pm"
                value={r.medicationId}
                checked={s.on}
                onChange={(e) => setState((p) => ({ ...p, [r.medicationId]: { ...(p[r.medicationId] ?? initial(r)), on: e.target.checked } }))}
                className="h-4 w-4 shrink-0 accent-brand-600"
                aria-label={r.tradeName}
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5">
                  <span className={`truncate text-sm font-bold ${s.on ? "text-gray-900" : "text-gray-400"}`}>{r.tradeName}</span>
                  {r.dispensedToday && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-px text-[10px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      <svg {...i} className="h-2.5 w-2.5"><path d="M20 6L9 17l-5-5" /></svg>
                      صُرف اليوم
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-gray-500">{r.asNeeded ? "عند الحاجة" : days !== null ? `تكفي ${daysText(days)}` : "الأيام غير محسوبة"}</p>
              </div>
              <div className={`flex h-8 w-20 shrink-0 items-center rounded-md border border-gray-200 bg-white ${s.on ? "" : "opacity-40"}`}>
                <input
                  name={`packs_${r.medicationId}`}
                  type="number"
                  min={0.5}
                  step="any"
                  dir="ltr"
                  disabled={!s.on}
                  value={s.packs}
                  onChange={(e) => setState((p) => ({ ...p, [r.medicationId]: { ...(p[r.medicationId] ?? initial(r)), packs: e.target.value } }))}
                  className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
                  aria-label={`عدد عبوات ${r.tradeName}`}
                />
                <span className="pe-1.5 text-[10px] font-bold text-gray-400">عبوة</span>
              </div>
            </li>
          );
        })}
      </ul>
      <SubmitButton
        className="btn-primary h-10 w-full"
        pendingText="جارٍ التسجيل..."
        confirmTitle="تسجيل صرف مخصّص"
        confirm={chosen.length ? `سيتم تسجيل صرف: ${chosen.map((r) => r.tradeName).join("، ")}.` : "لم تختر أي دواء."}
        confirmLabel="تسجيل الصرف"
      >
        <svg {...i} className="h-4 w-4"><path d="M20 6L9 17l-5-5" /></svg>
        صرف المحدد ({chosen.length})
      </SubmitButton>
    </form>
  );
}
