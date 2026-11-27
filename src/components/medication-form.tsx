import type { ReactNode } from "react";
import { saveMedication } from "@/app/actions/medications";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PhotoField } from "@/components/form-fields";
import type { Medication } from "@/generated/prisma/client";
import { MED_FORMS } from "@/lib/constants";
import { PACK_UNITS } from "@/lib/supply-math";
import { Select } from "./select";

export function MedicationForm({ medication }: { medication?: Medication }) {
  return (
    <ActionForm action={saveMedication} resetOnSuccess={!medication} className="space-y-5">
      {medication && <input type="hidden" name="id" value={medication.id} />}

      <PhotoField
        name="image"
        current={medication?.imageUrl}
        fit="contain"
        placeholder="pill"
        title="صورة الدواء"
        emptyTitle="أضف صورة العبوة"
        description="صوّر العبوة بالموبايل أو اسحب الصورة هنا. تظهر للصيدلاني عند كل صرف."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم التجاري" required>
          <input name="tradeName" className="input" defaultValue={medication?.tradeName} placeholder="مثال: Glucophage" required />
        </Field>
        <Field label="الاسم العلمي">
          <input name="scientificName" className="input" dir="ltr" placeholder="Metformin" defaultValue={medication?.scientificName ?? ""} />
        </Field>
        <Field label="التركيز">
          <input name="strength" className="input" dir="ltr" placeholder="500mg" defaultValue={medication?.strength ?? ""} />
        </Field>
        <Field label="الشكل الدوائي">
          <Select
            name="form"
            defaultValue={medication?.form ?? ""}
            placeholder="اختر الشكل"
            title="الشكل الدوائي"
            options={[{ value: "", label: "غير محدد" }, ...MED_FORMS.map((f) => ({ value: f, label: f }))]}
          />
        </Field>
        <Field
          label="محتوى العبوة"
          className="sm:col-span-2"
          hint="مثال: 30 حبة، 300 وحدة (قلم أنسولين)، 120 مل، 200 بخة. يُستخدم لحساب عدد أيام الدواء لكل مريض."
          badge={<span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-100">لحساب الأيام</span>}
        >
          <div className="flex h-11 items-stretch overflow-hidden rounded-lg border border-gray-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200 sm:w-80">
            <input id="packSize" name="packSize" type="number" min={0.1} step="any" dir="ltr" inputMode="decimal" placeholder="30" defaultValue={medication?.packSize ?? ""} aria-label="محتوى العبوة" className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
            <Select
              name="packUnit"
              defaultValue={medication?.packUnit ?? "حبة"}
              ariaLabel="وحدة العبوة"
              title="وحدة العبوة"
              className="w-32 shrink-0 border-s border-gray-200"
              triggerClassName="flex h-full w-full items-center gap-1.5 bg-gray-50 px-3 text-start text-sm font-bold text-gray-700 outline-none"
              options={PACK_UNITS.map((u) => ({ value: u, label: u }))}
            />
          </div>
        </Field>
        <Field label="ملاحظات" className="sm:col-span-2">
          <input name="notes" className="input" placeholder="يُحفظ في الثلاجة، يؤخذ بعد الأكل..." defaultValue={medication?.notes ?? ""} />
        </Field>
      </div>

      <SubmitButton className="btn-primary h-11 px-6">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
          <path d="M20 6L9 17l-5-5" />
        </svg>
        {medication ? "حفظ التعديلات" : "إضافة الدواء للمكتبة"}
      </SubmitButton>
    </ActionForm>
  );
}

function Field({ label, hint, required, badge, className = "", children }: { label: string; hint?: string; required?: boolean; badge?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <span className="mb-1.5 flex flex-wrap items-center gap-2 text-sm font-bold text-gray-700">
        <span>
          {label}
          {required && <span className="ms-1 text-red-500">*</span>}
        </span>
        {badge}
      </span>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}
