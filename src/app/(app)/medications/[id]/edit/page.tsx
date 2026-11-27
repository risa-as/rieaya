import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteMedication } from "@/app/actions/medications";
import { SubmitButton } from "@/components/action-form";
import { MedicationForm } from "@/components/medication-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmt } from "@/lib/supply-math";

export async function generateMetadata({ params }: PageProps<"/medications/[id]/edit">) {
  const { id } = await params;
  const m = await db.medication.findUnique({ where: { id }, select: { tradeName: true } });
  return { title: m ? `تعديل ${m.tradeName}` : "دواء" };
}

export default async function EditMedicationPage({ params }: PageProps<"/medications/[id]/edit">) {
  await requireUser();
  const { id } = await params;
  const medication = await db.medication.findUnique({
    where: { id },
    include: {
      _count: { select: { patients: true } },
      patients: { take: 6, orderBy: { createdAt: "desc" }, include: { patient: { select: { id: true, fullName: true, cardNumber: true } } } },
    },
  });
  if (!medication) notFound();
  const used = medication._count.patients;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
              <path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" />
            </svg>
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold leading-tight text-gray-900">{medication.tradeName}</h1>
            <p className="mt-0.5 text-sm text-gray-500">
              {[medication.scientificName, medication.strength, medication.form].filter(Boolean).join(" · ") || "تعديل بيانات الدواء"}
            </p>
          </div>
        </div>
        <Link href="/medications" className="btn-secondary h-10">رجوع للمكتبة</Link>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card">
          <MedicationForm medication={medication} />
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="card space-y-3">
            <h2 className="font-extrabold text-gray-900">الاستخدام</h2>
            <dl className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-gray-50 p-2.5 ring-1 ring-inset ring-gray-100">
                <dd className="text-lg font-extrabold text-gray-900">{used}</dd>
                <dt className="text-[11px] text-gray-500">مريض</dt>
              </div>
              <div className="rounded-lg bg-gray-50 p-2.5 ring-1 ring-inset ring-gray-100">
                <dd className="text-sm font-extrabold text-gray-900">{medication.packSize ? `${fmt(medication.packSize)} ${medication.packUnit ?? ""}` : "—"}</dd>
                <dt className="text-[11px] text-gray-500">محتوى العبوة</dt>
              </div>
            </dl>
            {medication.patients.length > 0 && (
              <ul className="divide-y divide-gray-100 text-sm">
                {medication.patients.map((pm) => (
                  <li key={pm.id}>
                    <Link href={`/patients/${pm.patient.id}`} className="flex items-center justify-between py-2 hover:text-brand-700">
                      <span className="truncate font-semibold">{pm.patient.fullName}</span>
                      <span className="shrink-0 text-xs text-gray-400" dir="ltr">{pm.patient.cardNumber}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {used > medication.patients.length && <p className="text-xs text-gray-400">و{used - medication.patients.length} آخرين</p>}
          </section>

          <section className="card space-y-2 border-red-100">
            <h2 className="font-extrabold text-gray-900">{used ? "إخفاء الدواء" : "حذف الدواء"}</h2>
            <p className="text-xs leading-5 text-gray-500">
              {used ? "الدواء مستخدم لدى مرضى، لذلك يُخفى من المكتبة ويبقى في ملفاتهم. يمكن إعادة تفعيله لاحقاً." : "الدواء غير مستخدم لدى أي مريض، فيمكن حذفه نهائياً."}
            </p>
            <form action={deleteMedication}>
              <input type="hidden" name="id" value={medication.id} />
              <SubmitButton
                className="btn h-10 w-full border border-red-200 bg-white text-red-600 hover:bg-red-50"
                pendingText="..."
                tone="danger"
                confirmTitle={used ? `إخفاء ${medication.tradeName}؟` : `حذف ${medication.tradeName} نهائياً؟`}
                confirm={used ? `سيُخفى من المكتبة ويبقى عند ${used} مريض.` : "لا يمكن التراجع عن الحذف."}
                confirmLabel={used ? "إخفاء" : "حذف نهائي"}
              >
                {used ? "إخفاء من المكتبة" : "حذف نهائي"}
              </SubmitButton>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
