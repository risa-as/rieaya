import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deleteSchedule,
  dispenseAction,
  removePatientMedication,
  undoDispensing,
} from "@/app/actions/patients";
import { SubmitButton } from "@/components/action-form";
import { CustomDispense, MedDoseForm, type DispenseRow, type MedOption } from "@/components/med-supply-forms";
import { MissingBar } from "@/components/missing-bar";
import { Thumb } from "@/components/ui";
import { ScheduleComposer, WhatsAppComposer } from "@/components/whatsapp-composer";
import { requireUser } from "@/lib/auth";
import { REPEAT_LABELS, SOURCE_LABELS, STATUS_LABELS } from "@/lib/constants";
import { db } from "@/lib/db";
import { colorOf } from "@/lib/diseases";
import { ageFromBirthYear, daysText, daysUntil, formatDate, formatDateTime, formatTime, isLocalToday, isRecent, dateParts, relativeDay } from "@/lib/format";
import { missingData, refillInfo, refillLabel, STATE_STYLES } from "@/lib/patient-status";
import { formatPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { doseText, fmt, lastItemsFor, medSupply } from "@/lib/supply";
import { nextRefillDate } from "@/lib/template";
import { createProvider } from "@/lib/whatsapp";
import { MessageError } from "@/components/message-error";

export async function generateMetadata({ params }: PageProps<"/patients/[id]">) {
  const { id } = await params;
  const p = await db.patient.findUnique({ where: { id }, select: { fullName: true } });
  return { title: p?.fullName ?? "مريض" };
}

export default async function PatientPage({ params }: PageProps<"/patients/[id]">) {
  await requireUser();
  const { id } = await params;
  const [patient, allMeds, templates, settings, diseaseColors, lastItems] = await Promise.all([
    db.patient.findUnique({
      where: { id },
      include: {
        medications: { include: { medication: true }, orderBy: { createdAt: "asc" } },
        dispensings: { orderBy: { dispensedAt: "desc" }, take: 6, include: { user: { select: { name: true } }, items: { include: { medication: { select: { tradeName: true } } } } } },
        schedules: { where: { active: true }, orderBy: { nextRunAt: "asc" } },
        messages: { orderBy: { createdAt: "desc" }, take: 8 },
        _count: { select: { medications: true, dispensings: true } },
      },
    }),
    db.medication.findMany({ where: { active: true }, orderBy: { tradeName: "asc" }, select: { id: true, tradeName: true, strength: true, packSize: true, packUnit: true } }),
    db.messageTemplate.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, body: true } }),
    getSettings(),
    db.disease.findMany({ select: { name: true, color: true } }),
    lastItemsFor(id),
  ]);
  if (!patient) notFound();

  const refill = nextRefillDate(patient);
  const info = refillInfo(patient);
  const style = STATE_STYLES[info.state];
  const sinceLast = patient.lastDispensedAt ? Math.max(0, -daysUntil(patient.lastDispensedAt)) : null;
  // دورة الصرف الفعلية: من آخر صرف إلى موعد الاستلام القادم
  const cycleDays = patient.lastDispensedAt && refill ? Math.max(1, Math.round((refill.getTime() - patient.lastDispensedAt.getTime()) / 86400000)) : null;
  const cycle = sinceLast === null || !cycleDays ? 0 : Math.min(100, Math.round((sinceLast / cycleDays) * 100));

  // أيام كل دواء
  const supplies = new Map(patient.medications.map((pm) => [pm.id, medSupply(pm, lastItems.get(pm.medicationId))]));
  const regularOut = patient.medications
    .filter((pm) => !pm.asNeeded && supplies.get(pm.id)!.runsOutAt)
    .map((pm) => ({ name: pm.medication.tradeName, at: supplies.get(pm.id)!.runsOutAt! }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const soonest = regularOut[0] ?? null;
  const spread = regularOut.length > 1 ? Math.round((regularOut.at(-1)!.at.getTime() - regularOut[0].at.getTime()) / 86400000) : 0;
  // صرف اليوم: يظهر بحالة «تم الصرف» بدل زر الصرف
  const latest = patient.dispensings[0] ?? null;
  const todayDisp = latest && isLocalToday(latest.dispensedAt) ? latest : null;
  const justDispensed = todayDisp ? isRecent(todayDisp.dispensedAt) : false;
  const dispensedTodayIds = new Set(
    patient.dispensings.filter((d) => isLocalToday(d.dispensedAt)).flatMap((d) => d.items.map((it) => it.medicationId).filter(Boolean) as string[]),
  );
  const medOptions: MedOption[] = allMeds;
  const dispenseRows: DispenseRow[] = patient.medications.map((pm) => ({
    medicationId: pm.medicationId,
    tradeName: pm.medication.tradeName,
    packUnit: pm.medication.packUnit,
    packSize: pm.medication.packSize,
    daily: supplies.get(pm.id)!.dailyUse,
    defaultPacks: pm.defaultPacks,
    asNeeded: pm.asNeeded,
    dispensedToday: dispensedTodayIds.has(pm.medicationId),
  }));
  const urgent = info.state === "overdue" || info.state === "today";
  const missing = missingData(patient);
  const colors = new Map(diseaseColors.map((d) => [d.name, d.color]));
  const age = ageFromBirthYear(patient.birthYear);
  const apiReady = createProvider(settings).isConfigured();
  const vars = {
    "{الاسم}": patient.fullName,
    "{الاسم_الأول}": patient.fullName.split(/\s+/)[0],
    "{الرقم}": patient.cardNumber,
    "{موعد_الاستلام}": refill ? formatDate(refill) : "",
    "{الأدوية}": patient.medications.map((m) => m.medication.tradeName).join("، "),
    "{الصيدلية}": settings.pharmacyName,
    "{هاتف_الصيدلية}": settings.pharmacyPhone,
  };
  const [prefix, digits] = patient.cardNumber.includes("-") ? patient.cardNumber.split("-", 2) : ["", patient.cardNumber];

  return (
    <div className="space-y-5">
      {/* ================= الرأس + حالة الصرف ================= */}
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Thumb src={patient.photoUrl} alt={patient.fullName} className="h-24 w-24 shrink-0 text-2xl ring-1 ring-gray-200" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="text-2xl font-extrabold leading-tight text-gray-900">{patient.fullName}</h1>
                {!patient.active && <span className="rounded-md bg-gray-200 px-2 py-0.5 text-xs font-bold text-gray-600">موقوف</span>}
              </div>

              {/* رقم الهوية: نفس لوحة البطاقة */}
              <div className="mt-2 inline-flex h-8 items-stretch overflow-hidden rounded-md bg-white ring-1 ring-inset ring-gray-200">
                <span className="flex items-center border-l border-gray-200 bg-brand-50/70 px-2 text-[11px] font-bold text-brand-700">رقم الهوية</span>
                <span className="flex items-center gap-1 px-2.5 font-extrabold text-brand-800" dir="ltr">
                  {prefix && <span className="text-xs text-gray-400">{prefix}</span>}
                  {prefix && <span className="text-xs text-gray-300">·</span>}
                  <span className="tabular-nums tracking-wider">{digits}</span>
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-gray-600">
                {patient.whatsapp ? (
                  <Meta icon={<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />} className="text-emerald-600">
                    <span dir="ltr" className="font-semibold text-gray-700">{formatPhone(patient.whatsapp)}</span>
                    {!patient.whatsappOptIn && <span className="ms-1 text-xs font-bold text-red-600">(أوقف الرسائل)</span>}
                  </Meta>
                ) : null}
                {patient.gender && (
                  <Meta icon={<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>}>{patient.gender}</Meta>
                )}
                {age && <Meta icon={<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>}>{age} سنة</Meta>}
                <Meta icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}>مسجّل منذ {formatDate(patient.createdAt)}</Meta>
              </div>

              {patient.diseases.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {patient.diseases.map((d) => {
                    const c = colorOf(colors.get(d));
                    return (
                      <span key={d} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${c.soft}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
                        {d}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex shrink-0 gap-2 sm:flex-col">
              <Link href={`/patients/${patient.id}/edit`} className="btn-secondary h-10 flex-1 justify-start sm:flex-none">
                <Icon className="h-4 w-4"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></Icon>
                تعديل
              </Link>
              <Link href={`/patients/${patient.id}/card`} className="btn-secondary h-10 flex-1 justify-start sm:flex-none">
                <Icon className="h-4 w-4"><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M7 15h4M14 10h3" /></Icon>
                الهوية
              </Link>
              {patient.whatsapp && (
                <a href="#whatsapp" className="btn-secondary h-10 flex-1 justify-start sm:flex-none">
                  <Icon className="h-4 w-4 text-emerald-600"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /></Icon>
                  رسالة
                </a>
              )}
            </div>
          </div>

          {patient.notes && (
            <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-900">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9l-6-6z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></Icon>
              <div>
                <p className="text-xs font-extrabold text-amber-800">ملاحظات</p>
                <p className="mt-0.5 whitespace-pre-line">{patient.notes}</p>
              </div>
            </div>
          )}

          {missing.length > 0 && <MissingBar items={missing} />}
        </section>

        {/* حالة الصرف */}
        <section className="card flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-extrabold text-gray-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <Icon className="h-4 w-4"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
              </span>
              الصرف الشهري
            </h2>
            <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold ring-1 ring-inset ${style.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              {refillLabel(info)}
            </span>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs font-semibold text-gray-500">
              <span>آخر صرف</span>
              <span>الاستلام القادم</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div className={`h-full rounded-full transition-all ${style.dot}`} style={{ width: `${cycle}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-sm font-bold text-gray-900">
              <span>{formatDate(patient.lastDispensedAt)}</span>
              <span>{refill ? formatDate(refill) : "—"}</span>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
            <Stat label="منذ آخر صرف" value={sinceLast === null ? "—" : sinceLast === 0 ? "اليوم" : daysText(sinceLast)} />
            <Stat label="مرات الصرف" value={String(patient._count.dispensings)} />
            <Stat label="متبقٍ للاستلام" value={info.days === null ? "—" : info.days < 0 ? `متأخر ${daysText(-info.days)}` : info.days === 0 ? "اليوم" : daysText(info.days)} />
            <Stat label="التذكير قبل" value={!patient.refillReminderEnabled ? "متوقف" : patient.reminderDaysBefore === 0 ? "يوم الموعد" : daysText(patient.reminderDaysBefore)} />
          </dl>

          {soonest && (
            <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 ring-1 ring-inset ring-gray-100">
              الموعد محسوب من أقرب دواء ينفد: <b className="text-gray-900">{soonest.name}</b>
            </p>
          )}
          {spread > 7 && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              الأدوية تنفد بفارق {daysText(spread)}. عدّل الكميات ليأتي المريض مرة واحدة.
            </p>
          )}

          {todayDisp ? (
            /* ===== تم الصرف اليوم ===== */
            <div
              key={todayDisp.id}
              className={`mt-auto pt-5 ${justDispensed ? "dispensed-in" : ""}`}
              role="status"
              aria-live="polite"
            >
              <div className="overflow-hidden rounded-lg border border-emerald-200 bg-gradient-to-b from-emerald-50 to-white">
                <div className="flex items-center gap-3 p-3.5">
                  <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                    <span className="dispensed-ring absolute inset-0 rounded-full bg-emerald-400 opacity-0" />
                    <span className="dispensed-badge relative flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
                        <path className="dispensed-check" d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-emerald-900">تم الصرف اليوم</p>
                    <p className="text-xs text-emerald-800/80">
                      الساعة {formatTime(todayDisp.dispensedAt)}
                      {todayDisp.user && <> · بواسطة {todayDisp.user.name}</>}
                    </p>
                  </div>
                  <form action={undoDispensing}>
                    <input type="hidden" name="id" value={todayDisp.id} />
                    <SubmitButton
                      className="btn h-8 bg-white px-2.5 py-0 text-xs text-gray-500 ring-1 ring-inset ring-gray-200 hover:bg-red-50 hover:text-red-600"
                      pendingText="..."
                      tone="danger"
                      confirmTitle="التراجع عن صرف اليوم؟"
                      confirm="سيُحذف هذا الصرف ويعود موعد الاستلام للصرف الذي قبله."
                      confirmLabel="تراجع"
                    >
                      <Icon className="h-3.5 w-3.5"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></Icon>
                      تراجع
                    </SubmitButton>
                  </form>
                </div>

                {todayDisp.items.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5 border-t border-emerald-100 px-3.5 py-2.5">
                    {todayDisp.items.map((it, n) => (
                      <li
                        key={it.id}
                        className="dispensed-item inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-xs font-bold text-gray-800 ring-1 ring-inset ring-emerald-200"
                        style={{ animationDelay: `${500 + n * 70}ms` }}
                      >
                        <Icon className="h-3 w-3 text-emerald-600"><path d="M20 6L9 17l-5-5" /></Icon>
                        {it.medication?.tradeName ?? "دواء محذوف"}
                        <span className="font-semibold text-gray-400" dir="ltr">×{fmt(it.packs)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-emerald-100 bg-white/70 px-3.5 py-2.5 text-xs">
                  <span className="text-gray-500">الاستلام القادم</span>
                  <span className="font-extrabold text-gray-900">
                    {refill ? formatDate(refill) : "—"}
                    {info.days !== null && info.days > 0 && <span className="ms-1.5 font-semibold text-emerald-700">(بعد {daysText(info.days)})</span>}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <form action={dispenseAction} className="mt-auto pt-5">
              <input type="hidden" name="patientId" value={patient.id} />
              <SubmitButton
                className={`btn h-12 w-full text-base ${urgent ? "bg-brand-600 text-white hover:bg-brand-700" : "border border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100"}`}
                pendingText="جارٍ التسجيل..."
                confirmTitle="تسجيل صرف الأدوية"
                confirm={`سيتم تسجيل صرف كل أدوية ${patient.fullName} المنتظمة اليوم بكمياتها المعتادة، ويُحسب موعد الاستلام القادم من أقرب دواء ينفد.`}
                confirmLabel="تسجيل الصرف"
              >
                <Icon className="h-5 w-5"><path d="M20 6L9 17l-5-5" /></Icon>
                صرف كل الأدوية اليوم
              </SubmitButton>
            </form>
          )}
          {patient.medications.length > 0 && (
            <details className="group/cd mt-2">
              <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-gray-500 transition hover:bg-gray-50 hover:text-brand-700 [&::-webkit-details-marker]:hidden">
                {todayDisp ? "صرف إضافي (دواء نسيه أو كمية أخرى)" : "صرف مخصّص (أدوية أو كميات محددة)"}
                <Icon className="h-3.5 w-3.5 transition group-open/cd:rotate-180"><path d="M6 9l6 6 6-6" /></Icon>
              </summary>
              <div className="pt-2">
                <CustomDispense key={latest?.id ?? "none"} patientId={patient.id} rows={dispenseRows} />
              </div>
            </details>
          )}
        </section>
      </div>

      {/* ================= الأدوية ================= */}
      <Panel
        id="medications"
        title="الأدوية"
        count={patient.medications.length}
        hint="الأدوية التي يستلمها المريض شهرياً"
        icon={<><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></>}
      >
        {patient.medications.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-gray-200 p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Icon className="h-6 w-6"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
            </span>
            <p className="mt-3 font-bold text-gray-800">لم تُضف أدوية لهذا المريض</p>
            <p className="text-sm text-gray-500">أضف أدويته الشهرية لتظهر بالصور عند كل زيارة.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {patient.medications.map((pm) => (
              <article key={pm.id} className="group flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white transition hover:border-gray-300 hover:shadow-md">
                <div className="relative flex h-40 items-center justify-center border-b border-gray-100 bg-gradient-to-b from-gray-50 to-white">
                  {pm.medication.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pm.medication.imageUrl} alt={pm.medication.tradeName} className="h-full w-full object-contain p-3" />
                  ) : (
                    <Icon className="h-12 w-12 text-brand-200"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
                  )}
                  {dispensedTodayIds.has(pm.medicationId) && (
                    <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
                      <Icon className="h-3 w-3"><path d="M20 6L9 17l-5-5" /></Icon>
                      صُرف اليوم
                    </span>
                  )}
                  {pm.medication.form && (
                    <span className="absolute end-2 top-2 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-bold text-gray-600 ring-1 ring-gray-200">{pm.medication.form}</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-extrabold text-gray-900">{pm.medication.tradeName}</p>
                      {pm.medication.scientificName && <p className="truncate text-xs text-gray-500" dir="ltr">{pm.medication.scientificName}</p>}
                    </div>
                    {pm.medication.strength && (
                      <span className="shrink-0 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-extrabold text-brand-700" dir="ltr">{pm.medication.strength}</span>
                    )}
                  </div>

                  <MedSupplyBlock pm={pm} supply={supplies.get(pm.id)!} />
                  {pm.notes && <p className="mt-2 text-xs leading-5 text-gray-600">{pm.notes}</p>}

                  <details className="group/ed mt-3">
                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-xs font-bold text-brand-700 hover:underline [&::-webkit-details-marker]:hidden">
                      <Icon className="h-3.5 w-3.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></Icon>
                      تعديل الجرعة والكمية
                    </summary>
                    <div className="mt-3 rounded-lg bg-gray-50 p-3 ring-1 ring-inset ring-gray-200">
                      <MedDoseForm
                        patientId={patient.id}
                        meds={medOptions}
                        fixedMedicationId={pm.medicationId}
                        defaults={{ doseAmount: pm.doseAmount, timesPerDay: pm.timesPerDay, asNeeded: pm.asNeeded, defaultPacks: pm.defaultPacks, notes: pm.notes }}
                        submitLabel="حفظ"
                      />
                    </div>
                  </details>

                  <form action={removePatientMedication} className="mt-auto flex justify-end pt-3">
                    <input type="hidden" name="id" value={pm.id} />
                    <SubmitButton
                      className="btn h-8 px-2.5 py-0 text-xs text-gray-400 hover:bg-red-50 hover:text-red-600"
                      pendingText="..."
                      tone="danger"
                      confirmTitle={`إزالة ${pm.medication.tradeName}؟`}
                      confirm="سيُزال الدواء من قائمة هذا المريض فقط، ويبقى في مكتبة الأدوية."
                      confirmLabel="إزالة"
                    >
                      <Icon className="h-3.5 w-3.5"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></Icon>
                      إزالة
                    </SubmitButton>
                  </form>
                </div>
              </article>
            ))}
          </div>
        )}

        <details className="group/add mt-4 rounded-lg border-2 border-dashed border-gray-200 transition open:border-solid open:border-brand-200 open:bg-brand-50/30">
          <summary className="flex cursor-pointer list-none items-center justify-center gap-2 p-3 text-sm font-bold text-gray-500 transition hover:text-brand-700 group-open/add:text-brand-700 [&::-webkit-details-marker]:hidden">
            <Icon className="h-4 w-4 transition group-open/add:rotate-45"><path d="M12 5v14M5 12h14" /></Icon>
            إضافة دواء للمريض
          </summary>
          <div className="border-t border-brand-100 p-4">
            {allMeds.length === 0 ? (
              <p className="text-sm text-gray-500">
                مكتبة الأدوية فارغة. <Link href="/medications" className="font-bold text-brand-700">أضف أدوية أولاً ←</Link>
              </p>
            ) : (
              <MedDoseForm patientId={patient.id} meds={medOptions} />
            )}
          </div>
        </details>
      </Panel>

      {/* ================= التواصل ================= */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel
          id="whatsapp"
          title="إرسال واتساب"
          hint="رسالة فورية للمريض"
          tone="wa"
          icon={<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />}
        >
          <WhatsAppComposer
            patientId={patient.id}
            phone={patient.whatsapp}
            phoneLabel={patient.whatsapp ? formatPhone(patient.whatsapp) : undefined}
            optIn={patient.whatsappOptIn}
            templates={templates}
            vars={vars}
            apiReady={apiReady}
          />
        </Panel>

        <Panel
          title="رسائل مجدولة"
          count={patient.schedules.length}
          hint="تُرسل تلقائياً في وقتها"
          tone="sky"
          icon={<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3" /></>}
        >
          {patient.schedules.length > 0 && (
            <ul className="mb-5 space-y-2">
              {patient.schedules.map((s) => {
                const dp = dateParts(s.nextRunAt);
                return (
                  <li key={s.id} className="flex items-stretch gap-3 rounded-lg border border-gray-200 bg-white p-2.5 transition hover:border-gray-300">
                    <DayBlock day={dp.day} month={dp.month} tone="sky" />
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-extrabold text-gray-900">{relativeDay(s.nextRunAt)}</span>
                        <span className="text-gray-400">·</span>
                        <span className="font-semibold text-gray-600">{dp.weekday} {formatTime(s.nextRunAt)}</span>
                        {s.repeat !== "NONE" && (
                          <span className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-px text-[10px] font-bold text-sky-700 ring-1 ring-inset ring-sky-200">
                            <Icon className="h-2.5 w-2.5"><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 014-4h14" /></Icon>
                            {REPEAT_LABELS[s.repeat]}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-gray-700">{s.body}</p>
                    </div>
                    <form action={deleteSchedule} className="self-start">
                      <input type="hidden" name="id" value={s.id} />
                      <SubmitButton
                        className="btn h-8 w-8 p-0 text-gray-400 hover:bg-red-50 hover:text-red-600"
                        ariaLabel="حذف الرسالة المجدولة"
                        pendingText="..."
                        tone="danger"
                        confirmTitle="حذف الرسالة المجدولة؟"
                        confirm="لن تُرسل هذه الرسالة."
                        confirmLabel="حذف"
                      >
                        <Icon className="h-4 w-4"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></Icon>
                      </SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          <ScheduleComposer patientId={patient.id} templates={templates} refillAt={refill ? refill.toISOString() : null} apiReady={apiReady} />
        </Panel>
      </div>

      {/* ================= السجلات ================= */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel
          title="سجل الصرف"
          count={patient._count.dispensings}
          hint={patient._count.dispensings > patient.dispensings.length ? `آخر ${patient.dispensings.length} عمليات` : "كل عمليات الصرف"}
          icon={<><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></>}
        >
          {patient.dispensings.length === 0 ? (
            <Empty icon={<><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></>} title="لا يوجد صرف مسجّل بعد" text="يظهر هنا كل صرف مع الأدوية وكمياتها." />
          ) : (
            <ol className="relative">
              {patient.dispensings.map((d, n) => {
                const dp = dateParts(d.dispensedAt);
                const first = n === 0;
                const isLast = n === patient.dispensings.length - 1;
                return (
                  <li key={d.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {!isLast && <span className="absolute bottom-0 start-[27px] top-16 w-px bg-gray-200" aria-hidden />}
                    <DayBlock day={dp.day} month={dp.month} tone={first ? "brand" : "gray"} />
                    <div className={`min-w-0 flex-1 rounded-lg p-3 ring-1 ring-inset ${first ? "bg-brand-50/40 ring-brand-100" : "bg-white ring-gray-200"}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-gray-900">
                            {relativeDay(d.dispensedAt)}
                            {first && <span className="rounded bg-brand-600 px-1.5 py-px text-[10px] font-bold text-white">الأحدث</span>}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                            <span>{dp.weekday} · {formatTime(d.dispensedAt)}</span>
                            {d.user && (
                              <span className="inline-flex items-center gap-1">
                                <Icon className="h-3 w-3"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></Icon>
                                {d.user.name}
                              </span>
                            )}
                          </p>
                        </div>
                        {first && (
                          <form action={undoDispensing}>
                            <input type="hidden" name="id" value={d.id} />
                            <SubmitButton
                              className="btn h-8 bg-white px-2.5 py-0 text-xs text-gray-500 ring-1 ring-inset ring-gray-200 hover:bg-red-50 hover:text-red-600"
                              pendingText="..."
                              tone="danger"
                              confirmTitle="التراجع عن آخر صرف؟"
                              confirm="سيُحذف هذا الصرف ويعود موعد الاستلام للصرف الذي قبله."
                              confirmLabel="تراجع"
                            >
                              <Icon className="h-3.5 w-3.5"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></Icon>
                              تراجع
                            </SubmitButton>
                          </form>
                        )}
                      </div>
                      {d.items.length > 0 ? (
                        <ul className="mt-2.5 flex flex-wrap gap-1.5">
                          {d.items.map((it) => (
                            <li key={it.id} className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-gray-700 ring-1 ring-inset ring-gray-200">
                              <Icon className="h-3 w-3 text-brand-600"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
                              {it.medication?.tradeName ?? "دواء محذوف"}
                              <span className="text-gray-400" dir="ltr">×{fmt(it.packs)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-[11px] text-gray-400">صرف بدون تفاصيل الأدوية</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel
          title="آخر الرسائل"
          count={patient.messages.length}
          hint="آخر 8 رسائل مرسلة للمريض"
          tone="wa"
          icon={<><path d="M4 4h16v12H5.2L4 17.2V4z" /><path d="M8 9h8M8 12h5" /></>}
        >
          {patient.messages.length === 0 ? (
            <Empty
              icon={<><path d="M4 4h16v12H5.2L4 17.2V4z" /><path d="M8 9h8M8 12h5" /></>}
              title="لم تُرسل رسائل بعد"
              text="الرسائل اليدوية والتلقائية والتذكيرات تظهر هنا."
              action={patient.whatsapp ? <a href="#whatsapp" className="btn-secondary h-9 text-xs">أرسل أول رسالة</a> : undefined}
            />
          ) : (
            <div className="space-y-2.5 rounded-lg bg-[#efeae2] p-3 ring-1 ring-inset ring-black/5">
              {patient.messages.map((m) => {
                const failed = m.status === "FAILED" || m.status === "CANCELLED";
                return (
                  <div key={m.id} className="ms-auto w-fit max-w-[92%]">
                    <div className={`rounded-lg rounded-se-sm px-3 py-2 shadow-sm ${failed ? "bg-red-50 ring-1 ring-inset ring-red-200" : "bg-[#d9fdd3]"}`}>
                      <p className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-white/70 px-1.5 py-px text-[10px] font-bold text-gray-600">{SOURCE_LABELS[m.source]}</span>
                        {m.status === "MANUAL" && <span className="rounded bg-white/70 px-1.5 py-px text-[10px] font-bold text-violet-700">يدوي</span>}
                      </p>
                      <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-gray-900">{m.body}</p>
                      {m.error && <MessageError raw={m.error} compact />}
                      <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-gray-500">
                        {formatDateTime(m.sentAt ?? m.scheduledFor)}
                        <MsgStatus status={m.status} />
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ---------- مكونات صغيرة ---------- */

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

const PANEL_TONES = {
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  wa: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
};

function Panel({ id, title, hint, count, icon, tone = "brand", children }: { id?: string; title: string; hint?: string; count?: number; icon: ReactNode; tone?: keyof typeof PANEL_TONES; children: ReactNode }) {
  return (
    <section id={id} className="card min-w-0 scroll-mt-24 p-0 sm:p-0">
      <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3.5 sm:px-5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${PANEL_TONES[tone]}`}>
          <Icon className="h-[18px] w-[18px]">{icon}</Icon>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-extrabold text-gray-900">
            {title}
            {count !== undefined && <span className="rounded-md bg-gray-100 px-1.5 text-xs font-bold text-gray-500">{count}</span>}
          </h2>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Meta({ icon, className = "text-gray-400", children }: { icon: ReactNode; className?: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={`h-4 w-4 ${className}`}>{icon}</Icon>
      {children}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 px-2 py-2 ring-1 ring-inset ring-gray-100">
      <dd className="text-sm font-extrabold text-gray-900">{value}</dd>
      <dt className="text-[11px] text-gray-500">{label}</dt>
    </div>
  );
}

/** أيام الدواء: الجرعة، كم تكفي، ومتى ينفد */
function MedSupplyBlock({
  pm,
  supply,
}: {
  pm: { asNeeded: boolean; doseAmount: number | null; timesPerDay: number | null; defaultPacks: number | null; dosage: string | null; frequency: string | null; monthlyQuantity: string | null; medication: { packSize: number | null; packUnit: string | null } };
  supply: ReturnType<typeof medSupply>;
}) {
  const dose = doseText(pm, pm.medication.packUnit);
  const legacy = [pm.dosage, pm.frequency, pm.monthlyQuantity].filter(Boolean).join(" — ");

  if (pm.asNeeded) {
    return (
      <div className="mt-3 rounded-md bg-gray-50 px-3 py-2 text-xs ring-1 ring-inset ring-gray-100">
        <p className="font-bold text-gray-700">{dose}</p>
        <p className="text-gray-500">لا يؤثر على موعد الاستلام</p>
      </div>
    );
  }

  if (supply.missing.length) {
    const labels = { dose: "الجرعة", times: "عدد المرات", pack: "محتوى العبوة" };
    return (
      <div className="mt-3 space-y-1.5">
        {legacy && <p className="text-xs font-semibold text-gray-600">{legacy}</p>}
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
          لحساب الأيام أكمل: {supply.missing.map((m) => labels[m]).join("، ")}
        </p>
      </div>
    );
  }

  const left = supply.runsOutAt ? daysUntil(supply.runsOutAt) : null;
  const pct = left !== null && supply.daysLastSupply ? Math.max(0, Math.min(100, Math.round((left / supply.daysLastSupply) * 100))) : null;
  const tone = left === null ? "bg-gray-300" : left < 0 ? "bg-red-500" : left <= 3 ? "bg-amber-500" : "bg-brand-500";

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-gray-700">{dose}</span>
        {supply.daysPerDefault !== null && (
          <span className="shrink-0 rounded-md bg-brand-50 px-2 py-0.5 font-extrabold text-brand-700">
            {fmt(pm.defaultPacks ?? 1)} عبوة = {daysText(supply.daysPerDefault)}
          </span>
        )}
      </div>
      {supply.runsOutAt ? (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct ?? 0}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px]">
            <span className={`font-bold ${left! < 0 ? "text-red-600" : left! <= 3 ? "text-amber-700" : "text-gray-700"}`}>
              {left! < 0 ? `نفد منذ ${daysText(-left!)}` : left === 0 ? "ينفد اليوم" : `متبقٍ ${daysText(left!)}`}
            </span>
            <span className="text-gray-400">ينفد {formatDate(supply.runsOutAt)}</span>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-gray-400">يبدأ الحساب من أول صرف لهذا الدواء.</p>
      )}
    </div>
  );
}

/** كتلة تاريخ بشكل ورقة تقويم */
function DayBlock({ day, month, tone }: { day: string; month: string; tone: "brand" | "gray" | "sky" }) {
  const t = {
    brand: "bg-brand-600 text-white ring-brand-600",
    sky: "bg-sky-50 text-sky-800 ring-sky-200",
    gray: "bg-white text-gray-700 ring-gray-200",
  }[tone];
  return (
    <div className={`relative z-10 flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg ring-1 ring-inset ${t}`}>
      <span className="text-lg font-extrabold leading-none tabular-nums">{day}</span>
      <span className={`mt-1 px-0.5 text-center text-[9px] font-bold leading-[1.15] ${tone === "brand" ? "text-white/80" : "opacity-60"}`}>{month}</span>
    </div>
  );
}

/** حالة الرسالة بعلامات واتساب */
function MsgStatus({ status }: { status: string }) {
  const label = STATUS_LABELS[status]?.label ?? status;
  if (status === "FAILED" || status === "CANCELLED")
    return (
      <span className="inline-flex items-center gap-0.5 font-bold text-red-600" title={label}>
        <Icon className="h-3.5 w-3.5"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></Icon>
        {label}
      </span>
    );
  if (status === "QUEUED" || status === "SENDING")
    return <span title={label}><Icon className="h-3.5 w-3.5 text-gray-400"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon></span>;
  if (status === "SENT" || status === "MANUAL")
    return <span title={label}><Icon className="h-3.5 w-3.5 text-gray-500"><path d="M5 13l4 4L19 7" /></Icon></span>;
  return (
    <span title={label}>
      <Icon className={`h-3.5 w-3.5 ${status === "READ" ? "text-sky-500" : "text-gray-500"}`}><path d="M2 13l4 4L14 7M10 15l2 2 10-10" /></Icon>
    </span>
  );
}

/** حالة فارغة */
function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg border-2 border-dashed border-gray-200 px-4 py-8 text-center">
      <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400">
        <Icon className="h-5 w-5">{icon}</Icon>
      </span>
      <p className="font-bold text-gray-800">{title}</p>
      <p className="text-sm text-gray-500">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
