import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ManualSendRow } from "@/components/manual-send-row";
import { Thumb } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { STATUS_LABELS } from "@/lib/constants";
import { db } from "@/lib/db";
import { addDays, daysText, endOfLocalDay, formatDate, formatLongToday, formatTime, startOfLocalDay } from "@/lib/format";
import { getDueReminders, renderForPatient } from "@/lib/messaging";
import { formatPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { createProvider } from "@/lib/whatsapp";
import { explainError } from "@/lib/message-errors";

export const metadata: Metadata = { title: "رسائل اليوم" };

const RANGES = [
  { days: 0, label: "اليوم" },
  { days: 3, label: "خلال 3 أيام" },
  { days: 7, label: "خلال أسبوع" },
];

export default async function ManualMessagesPage({ searchParams }: PageProps<"/messages/manual">) {
  await requireUser();
  const sp = await searchParams;
  const ahead = RANGES.some((r) => r.days === Number(sp.ahead)) ? Number(sp.ahead) : 0;
  const today = startOfLocalDay();
  const tomorrow = endOfLocalDay();

  const [settings, all, sentToday] = await Promise.all([
    getSettings(),
    getDueReminders(addDays(tomorrow, 7)),
    db.message.findMany({
      where: { source: "REMINDER", createdAt: { gte: today } },
      orderBy: { createdAt: "desc" },
      include: { patient: { select: { id: true, fullName: true, cardNumber: true, photoUrl: true } }, createdBy: { select: { name: true } } },
    }),
  ]);
  const apiReady = createProvider(settings).isConfigured();
  const auto = settings.reminderMode === "auto";

  const inRange = (days: number) => all.filter((d) => d.remindAt <= addDays(tomorrow, days));
  const due = inRange(ahead);
  const late = due.filter((d) => d.dueAt < today);
  const dueToday = due.filter((d) => d.dueAt >= today && d.dueAt < tomorrow);
  const upcoming = due.filter((d) => d.dueAt >= tomorrow);

  const todayTotal = inRange(0).length + sentToday.length;
  const progress = todayTotal ? Math.round((sentToday.length / todayTotal) * 100) : 100;

  const groups = [
    { key: "late", title: "متأخرون عن الاستلام", hint: "مضى موعدهم ولم يستلموا", tone: "red" as const, items: late },
    { key: "today", title: "موعدهم اليوم", hint: "ذكّرهم ليستلموا اليوم", tone: "amber" as const, items: dueToday },
    { key: "soon", title: "موعدهم قريب", hint: "تذكير مسبق قبل الموعد", tone: "sky" as const, items: upcoming },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="space-y-5">
      {/* ================= الرأس ================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#25d366] text-white shadow-sm">
            <Icon className="h-6 w-6"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /><path d="M9 10h6M9 13.5h4" /></Icon>
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">رسائل اليوم</h1>
            <p className="mt-0.5 text-sm text-gray-500">تذكير المرضى بموعد استلام أدويتهم · {formatLongToday()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/settings#reminders"
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold ring-1 ring-inset transition ${
              auto ? "bg-brand-50 text-brand-700 ring-brand-200 hover:bg-brand-100" : "bg-white text-gray-700 ring-gray-200 hover:bg-gray-50"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${auto ? "animate-pulse bg-brand-500" : "bg-gray-400"}`} />
            {auto ? "الإرسال آلي" : "الإرسال يدوي"}
          </Link>
          <Link href="/settings#reminders" className="btn-secondary h-10">
            <Icon className="h-4 w-4"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></Icon>
            نص التذكير
          </Link>
        </div>
      </div>

      {/* ================= تقدّم اليوم ================= */}
      <section className="card p-0 sm:p-0">
        <div className="grid grid-cols-3 sm:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="col-span-3 p-4 sm:col-span-1 sm:p-5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-bold text-gray-700">إنجاز اليوم</p>
              <p className="text-sm font-extrabold text-gray-900">
                <span className="text-2xl tabular-nums">{sentToday.length}</span>
                <span className="text-gray-400"> / {todayTotal}</span>
              </p>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full bg-[#25d366] transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {todayTotal === 0 ? "لا توجد تذكيرات مستحقة اليوم" : progress === 100 ? "أنجزت كل تذكيرات اليوم 🎉" : `متبقٍ ${inRange(0).length} رسالة لإكمال اليوم`}
            </p>
          </div>
          <Stat tone="red" label="متأخرون" value={late.length} icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5M12 16h.01" /></>} />
          <Stat edge tone="amber" label="موعدهم اليوم" value={dueToday.length} icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} />
          <Stat edge tone="green" label="أُرسلت اليوم" value={sentToday.length} icon={<path d="M20 6L9 17l-5-5" />} />
        </div>
      </section>

      {!auto && !apiReady && (
        <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50/70 p-3.5 text-sm text-sky-900">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sky-600"><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></Icon>
          <p>
            اضغط <b>«فتح واتساب»</b> لكل مريض: تُفتح المحادثة والرسالة جاهزة، اضغط إرسال داخل واتساب وسيُسجَّل التذكير هنا تلقائياً.
          </p>
        </div>
      )}
      {auto && (
        <div className="flex items-start gap-3 rounded-lg border border-brand-200 bg-brand-50/60 p-3.5 text-sm text-brand-900">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></Icon>
          <p>الإرسال الآلي مفعّل: النظام يرسل التذكيرات في وقتها. القائمة أدناه تعرض فقط من لم يُرسل له بعد.</p>
        </div>
      )}

      {/* ================= قائمة الإرسال ================= */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-extrabold text-gray-900">
              بانتظار التذكير
              <span className="rounded-md bg-gray-900 px-2 py-0.5 text-xs font-bold text-white">{due.length}</span>
            </h2>
            <nav className="flex rounded-lg bg-gray-100 p-1" aria-label="المدى">
              {RANGES.map((r) => {
                const active = r.days === ahead;
                return (
                  <Link
                    key={r.days}
                    href={r.days ? `/messages/manual?ahead=${r.days}` : "/messages/manual"}
                    className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition ${active ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                  >
                    {r.label}
                    <span className={`rounded px-1 text-[10px] tabular-nums ${active ? "bg-brand-50 text-brand-700" : "bg-gray-200 text-gray-500"}`}>{inRange(r.days).length}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {due.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
                <Icon className="h-7 w-7"><path d="M20 6L9 17l-5-5" /></Icon>
              </span>
              <p className="mt-2 text-lg font-extrabold text-gray-900">لا أحد بانتظار التذكير</p>
              <p className="max-w-sm text-sm text-gray-500">
                {sentToday.length ? `أرسلت ${sentToday.length} تذكير اليوم. عمل رائع!` : "لا يوجد مرضى مستحقون للتذكير في هذا المدى."}
              </p>
              {ahead < 7 && (
                <Link href="/messages/manual?ahead=7" className="btn-secondary mt-2 h-9 text-xs">عرض مواعيد الأسبوع</Link>
              )}
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <span className={`h-2 w-2 rounded-full ${DOT[g.tone]}`} />
                  <h3 className="text-sm font-extrabold text-gray-800">{g.title}</h3>
                  <span className="text-xs text-gray-400">· {g.items.length} · {g.hint}</span>
                </div>
                <ul className="space-y-2">
                  {g.items.map(({ patient, dueAt }) => {
                    const body = renderForPatient(settings.reminderTemplate, patient, settings);
                    const days = Math.round((startOfLocalDay(dueAt).getTime() - today.getTime()) / 86400000);
                    return (
                      <li key={patient.id} className={`card overflow-hidden border-s-4 p-0 sm:p-0 ${BORDER[g.tone]}`}>
                        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <Thumb src={patient.photoUrl} alt={patient.fullName} className="h-11 w-11 shrink-0 text-sm ring-1 ring-gray-200" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <Link href={`/patients/${patient.id}`} className="truncate font-extrabold text-gray-900 hover:text-brand-700">{patient.fullName}</Link>
                                <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${BADGE[g.tone]}`}>
                                  {days < 0 ? `متأخر ${daysText(-days)}` : days === 0 ? "الموعد اليوم" : days === 1 ? "الموعد غداً" : `بعد ${daysText(days)}`}
                                </span>
                              </div>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                                <span className="font-bold text-brand-700" dir="ltr">{patient.cardNumber}</span>
                                <span className="text-gray-300">·</span>
                                <span dir="ltr">{formatPhone(patient.whatsapp)}</span>
                                <span className="text-gray-300">·</span>
                                <span>الموعد {formatDate(dueAt)}</span>
                              </p>
                            </div>
                          </div>
                          <ManualSendRow patientId={patient.id} phone={patient.whatsapp!} body={body} apiReady={apiReady} />
                        </div>

                        <details className="group border-t border-gray-100">
                          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 text-xs text-gray-500 transition hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
                            {patient.medications.length > 0 && (
                              <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                                {patient.medications.slice(0, 4).map((m) => (
                                  <span key={m.id} className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-600">{m.medication.tradeName}</span>
                                ))}
                                {patient.medications.length > 4 && <span className="px-1 text-[11px]">+{patient.medications.length - 4}</span>}
                              </span>
                            )}
                            <span className="ms-auto inline-flex shrink-0 items-center gap-1 font-bold text-gray-500 group-open:text-brand-700">
                              معاينة الرسالة
                              <Icon className="h-3.5 w-3.5 transition group-open:rotate-180"><path d="M6 9l6 6 6-6" /></Icon>
                            </span>
                          </summary>
                          <div className="bg-[#efeae2] p-3">
                            <div className="ms-auto w-fit max-w-[92%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-sm leading-6 text-gray-900 shadow-sm">
                              <p className="whitespace-pre-wrap break-words">{body}</p>
                            </div>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </section>

        {/* ================= أُرسلت اليوم ================= */}
        <aside className="card p-0 sm:p-0 lg:sticky lg:top-24">
          <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
              <Icon className="h-[18px] w-[18px]"><path d="M2 13l4 4L14 7M10 15l2 2 10-10" /></Icon>
            </span>
            <div>
              <h2 className="flex items-center gap-2 font-extrabold text-gray-900">
                أُرسلت اليوم
                <span className="rounded-md bg-gray-100 px-1.5 text-xs font-bold text-gray-500">{sentToday.length}</span>
              </h2>
              <p className="text-xs text-gray-500">تذكيرات الاستلام المرسلة منذ الصباح</p>
            </div>
          </header>
          {sentToday.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-gray-400">لم يُرسل أي تذكير بعد اليوم.</p>
          ) : (
            <ul className="max-h-[560px] divide-y divide-gray-100 overflow-y-auto">
              {sentToday.map((m) => {
                const failed = m.status === "FAILED" || m.status === "CANCELLED";
                return (
                  <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Thumb src={m.patient?.photoUrl} alt={m.patient?.fullName ?? ""} className="h-8 w-8 shrink-0 text-[11px]" />
                    <div className="min-w-0 flex-1">
                      {m.patient ? (
                        <Link href={`/patients/${m.patient.id}`} className="block truncate text-sm font-bold text-gray-900 hover:text-brand-700">{m.patient.fullName}</Link>
                      ) : (
                        <span className="text-sm font-bold text-gray-500" dir="ltr">{m.phone}</span>
                      )}
                      <p className="text-[11px] text-gray-500">
                        {formatTime(m.createdAt)} · {m.channel === "MANUAL" ? "يدوي" : "تلقائي"}
                        {m.createdBy && ` · ${m.createdBy.name}`}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${failed ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}
                      title={m.error ? explainError(m.error).title : undefined}
                    >
                      {STATUS_LABELS[m.status]?.label ?? m.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-t border-gray-100 px-4 py-2.5">
            <Link href="/messages" className="text-xs font-bold text-brand-700 hover:underline">سجل الرسائل الكامل ←</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------- مكونات صغيرة ---------- */

type Tone = "red" | "amber" | "sky" | "green";
const DOT: Record<Tone, string> = { red: "bg-red-500", amber: "bg-amber-500", sky: "bg-sky-500", green: "bg-emerald-500" };
const BORDER: Record<Tone, string> = { red: "border-s-red-500", amber: "border-s-amber-400", sky: "border-s-sky-400", green: "border-s-emerald-500" };
const BADGE: Record<Tone, string> = {
  red: "bg-red-50 text-red-700 ring-red-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

function Stat({ tone, label, value, icon, edge }: { tone: Tone; label: string; value: number; icon: ReactNode; edge?: boolean }) {
  return (
    <div className={`flex flex-col items-center gap-2 border-t border-gray-100 p-3 text-center sm:flex-row sm:gap-3 sm:border-t-0 sm:border-s sm:p-5 sm:text-start ${edge ? "border-s" : ""}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${BADGE[tone]}`}>
        <Icon className="h-5 w-5">{icon}</Icon>
      </span>
      <div>
        <p className="text-2xl font-extrabold leading-none tabular-nums text-gray-900">{value}</p>
        <p className="mt-1 text-xs font-semibold text-gray-500">{label}</p>
      </div>
    </div>
  );
}
