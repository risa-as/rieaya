import type { ReactNode } from "react";
import Link from "next/link";
import { savePatient } from "@/app/actions/patients";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { CardPreview } from "@/components/card-preview";
import { DiseasePicker } from "@/components/disease-picker";
import { AffixInput, PhotoField, Segmented, ToggleCard } from "@/components/form-fields";
import type { Patient } from "@/generated/prisma/client";
import { getActiveDiseases } from "@/lib/diseases";
import { formatDate } from "@/lib/format";
import { getSettings, peekNextCardNumber } from "@/lib/settings";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export async function PatientForm({ patient }: { patient?: Patient }) {
  const [diseases, settings, nextNumber] = await Promise.all([
    getActiveDiseases(),
    getSettings(),
    patient ? Promise.resolve(patient.cardNumber) : peekNextCardNumber(),
  ]);
  const cancelHref = patient ? `/patients/${patient.id}` : "/patients";
  const submitLabel = patient ? "حفظ التعديلات" : "إضافة المريض وإنشاء الهوية";

  return (
    <ActionForm action={savePatient} className="pb-24 lg:pb-0">
      {patient && <input type="hidden" name="id" value={patient.id} />}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ========== النموذج ========== */}
        <div className="space-y-5">
          <Section
            n={1}
            title="البيانات الشخصية"
            hint="الاسم مطلوب، والباقي يساعد في التواصل والتعرّف على المريض."
            icon={<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الاسم الكامل" required className="sm:col-span-2">
                <input name="fullName" className="input h-11 py-0 text-base font-semibold" defaultValue={patient?.fullName} placeholder="مثال: أحمد علي حسين" required autoFocus={!patient} aria-label="الاسم الكامل" />
              </Field>
              <Field
                label="رقم الهاتف"
                className="sm:col-span-2"
                badge={
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    <svg {...i} className="h-3 w-3"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /></svg>
                    يجب أن يكون عليه واتساب
                  </span>
                }
                hint="تُرسل عليه تذكيرات الاستلام والرسائل، فتأكد أن المريض يستخدم واتساب على هذا الرقم."
              >
                <AffixInput
                  name="phone"
                  dir="ltr"
                  inputMode="tel"
                  placeholder="07xxxxxxxxx"
                  defaultValue={patient?.phone ?? patient?.whatsapp ?? ""}
                  icon={<svg {...i} className="h-4 w-4 text-emerald-500"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /></svg>}
                />
              </Field>
              <Field label="الجنس" required>
                <Segmented name="gender" required defaultValue={patient?.gender ?? ""} options={[{ value: "ذكر", label: "ذكر" }, { value: "أنثى", label: "أنثى" }]} />
              </Field>
              <Field label="سنة الميلاد">
                <AffixInput name="birthYear" type="number" dir="ltr" min={1900} max={2100} placeholder="1965" defaultValue={patient?.birthYear ?? ""} icon={<svg {...i} className="h-4 w-4"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>} />
              </Field>
              <Field label="صورة المريض" className="sm:col-span-2">
                <PhotoField name="photo" current={patient?.photoUrl} />
              </Field>
            </div>
          </Section>

          <Section
            n={2}
            title="الأمراض المزمنة"
            hint="تُستخدم في الفلترة والحملات الجماعية. أضف مرضاً جديداً إن لم تجده."
            icon={<><path d="M19.5 12.6L12 20l-7.5-7.4A4.6 4.6 0 0112 6.6a4.6 4.6 0 017.5 6z" /><path d="M8 12h2l1-2 2 4 1-2h2" /></>}
          >
            <DiseasePicker options={diseases} defaultSelected={patient?.diseases ?? []} />
            <Field label="ملاحظات" hint="حساسية من دواء، تعليمات خاصة، ملاحظات للصيدلاني...">
              <textarea name="notes" className="input min-h-24 text-sm" defaultValue={patient?.notes ?? ""} placeholder="مثال: حساسية من البنسلين" />
            </Field>
          </Section>

          <Section
            n={3}
            title="الواتساب وتذكير الاستلام"
            hint="متى وكيف نذكّر المريض بموعد استلام أدويته."
            icon={<><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 21a1.9 1.9 0 003.4 0" /></>}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <ToggleCard
                name="whatsappOptIn"
                defaultChecked={patient?.whatsappOptIn ?? true}
                title="موافق على رسائل الواتساب"
                description="يستلم التذكيرات والرسائل العامة. يتوقف تلقائياً إذا أرسل «إيقاف»."
                icon={<svg {...i} className="h-4 w-4"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /></svg>}
              />
              <ToggleCard
                name="refillReminderEnabled"
                defaultChecked={patient?.refillReminderEnabled ?? true}
                title="تذكير بموعد الاستلام"
                description="رسالة قبل موعد استلام الأدوية الشهري."
                icon={<svg {...i} className="h-4 w-4"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3" /></svg>}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="مدة الصرف الافتراضية" hint="تُستخدم فقط للأدوية التي لم تُحدد جرعتها ومحتوى عبوتها؛ غير ذلك تُحسب الأيام لكل دواء تلقائياً">
                <AffixInput name="refillIntervalDays" type="number" min={1} max={365} dir="ltr" suffix="يوم" defaultValue={patient?.refillIntervalDays ?? 30} />
              </Field>
              <Field label="التذكير قبل الموعد بـ" hint="0 = في يوم الموعد نفسه">
                <AffixInput name="reminderDaysBefore" type="number" min={0} max={30} dir="ltr" suffix="أيام" defaultValue={patient?.reminderDaysBefore ?? 3} />
              </Field>
            </div>
          </Section>
        </div>

        {/* ========== المعاينة والحفظ ========== */}
        <aside className="order-first lg:sticky lg:top-24 lg:order-none">
          <CardPreview
            brand={{
              pharmacyName: settings.pharmacyName,
              pharmacyPhone: settings.pharmacyPhone,
              logoUrl: settings.pharmacyLogoUrl,
              showDiseases: settings.cardShowDiseases,
            }}
            diseaseColors={Object.fromEntries(diseases.map((d) => [d.name, d.color]))}
            issuedAt={formatDate(patient?.createdAt ?? new Date())}
            cardNumber={nextNumber}
            predicted={!patient}
            initialPhoto={patient?.photoUrl}
          >
            <div className="hidden space-y-2 lg:block">
              <SubmitButton className="btn-primary h-12 w-full text-base" pendingText="جارٍ الحفظ...">
                <svg {...i} className="h-5 w-5"><path d="M20 6L9 17l-5-5" /></svg>
                {submitLabel}
              </SubmitButton>
              <Link href={cancelHref} className="btn-secondary h-11 w-full">إلغاء</Link>
            </div>
          </CardPreview>
        </aside>
      </div>

      {/* شريط الحفظ على الموبايل */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl gap-2">
          <Link href={cancelHref} className="btn-secondary h-12 px-4">إلغاء</Link>
          <SubmitButton className="btn-primary h-12 flex-1 text-base" pendingText="جارٍ الحفظ...">{submitLabel}</SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}

function Section({ n, title, hint, icon, children }: { n: number; title: string; hint: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="card space-y-5 p-0 sm:p-0">
      <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-4 sm:px-5">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
          <svg {...i} className="h-5 w-5">{icon}</svg>
          <span className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] font-extrabold text-white ring-2 ring-white">{n}</span>
        </span>
        <div className="min-w-0">
          <h2 className="font-extrabold text-gray-900">{title}</h2>
          <p className="text-xs text-gray-500">{hint}</p>
        </div>
      </header>
      <div className="space-y-5 px-4 pb-5 sm:px-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  required,
  badge,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  badge?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <span className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-gray-700">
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
