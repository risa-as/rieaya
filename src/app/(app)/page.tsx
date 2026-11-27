import type { ReactNode } from "react";
import Link from "next/link";
import { dispenseAction } from "@/app/actions/patients";
import { SubmitButton } from "@/components/action-form";
import { HeroSearch } from "@/components/hero-search";
import { HomeStat, Icons, Meta } from "@/components/home-stat";
import { Thumb } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { colorOf } from "@/lib/diseases";
import { db } from "@/lib/db";
import { addDays, daysAgo, endOfLocalDay, formatLongToday, formatTime, greeting, relativeDay, startOfLocalDay } from "@/lib/format";
import { getDueReminders } from "@/lib/messaging";
import { missingData, refillInfo, refillLabel, STATE_PRIORITY, STATE_STYLES } from "@/lib/patient-status";
import { getSettings } from "@/lib/settings";
import { createProvider } from "@/lib/whatsapp";

const WEEKDAY = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: process.env.APP_TIMEZONE || "Asia/Baghdad", weekday: "short" });

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const { error } = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const [activePatients, newPatients, meds, medsNoPack, queued, failed, sentToday, due, recent, diseaseRows, settings] = await Promise.all([
    db.patient.findMany({
      where: { active: true },
      select: {
        id: true,
        fullName: true,
        cardNumber: true,
        photoUrl: true,
        diseases: true,
        whatsapp: true,
        gender: true,
        lastDispensedAt: true,
        refillIntervalDays: true,
        nextRefillAt: true,
        _count: { select: { medications: true } },
      },
    }),
    db.patient.count({ where: { active: true, createdAt: { gte: daysAgo(30) } } }),
    db.medication.count({ where: { active: true } }),
    db.medication.count({ where: { active: true, packSize: null } }),
    db.message.count({ where: { status: "QUEUED" } }),
    db.message.count({ where: { status: "FAILED", createdAt: { gte: daysAgo(7) } } }),
    db.message.count({ where: { status: { in: ["SENT", "DELIVERED", "READ", "MANUAL"] }, sentAt: { gte: startOfLocalDay() } } }),
    getDueReminders(endOfLocalDay()),
    db.dispensing.findMany({
      orderBy: { dispensedAt: "desc" },
      take: 5,
      include: { patient: { select: { id: true, fullName: true, photoUrl: true } }, user: { select: { name: true } }, _count: { select: { items: true } } },
    }),
    db.disease.findMany({ where: { active: true }, select: { name: true, color: true } }),
    getSettings(),
  ]);

  const rows = activePatients.map((p) => ({ ...p, info: refillInfo(p) }));
  const overdue = rows.filter((r) => r.info.state === "overdue").length;
  const dueToday = rows.filter((r) => r.info.state === "today").length;
  const toDispense = overdue + dueToday;
  const queue = rows
    .filter((r) => r.info.state === "overdue" || r.info.state === "today")
    .sort((a, b) => STATE_PRIORITY[a.info.state] - STATE_PRIORITY[b.info.state] || (a.info.days ?? 0) - (b.info.days ?? 0));

  // الأسبوع القادم: عدد المرضى المستحقين لكل يوم
  const today0 = startOfLocalDay();
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today0, i);
    const n = rows.filter((r) => r.info.days === i).length;
    return { i, label: i === 0 ? "اليوم" : i === 1 ? "غداً" : WEEKDAY.format(day), n };
  });
  const weekMax = Math.max(1, ...week.map((d) => d.n));
  const weekTotal = week.reduce((s, d) => s + d.n, 0);

  // يحتاج انتباهك
  const incomplete = rows.filter((r) => missingData(r).length > 0).length;
  const neverDispensed = rows.filter((r) => r.info.state === "new").length;
  const apiReady = createProvider(settings).isConfigured();
  const alerts = [
    incomplete && { tone: "amber", text: `${incomplete} مريض بيانات ملفه ناقصة`, href: "/patients?view=incomplete", icon: <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /> },
    neverDispensed && { tone: "sky", text: `${neverDispensed} مريض لم يُسجّل له صرف بعد`, href: "/patients?view=new", icon: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4l2 2" /></> },
    medsNoPack && { tone: "amber", text: `${medsNoPack} دواء بدون محتوى العبوة`, href: "/medications?view=nopack", icon: <path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /> },
    failed && { tone: "red", text: `${failed} رسالة فشلت هذا الأسبوع`, href: "/messages?view=failed", icon: <><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></> },
    isAdmin && !apiReady && settings.whatsappProvider !== "none" && { tone: "gray", text: "مزود الواتساب غير مكتمل", href: "/settings#whatsapp", icon: <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /> },
  ].filter(Boolean) as { tone: keyof typeof ALERT; text: string; href: string; icon: ReactNode }[];

  // توزيع الأمراض
  const colors = new Map(diseaseRows.map((d) => [d.name, d.color]));
  const dist = diseaseRows
    .map((d) => ({ name: d.name, n: rows.filter((r) => r.diseases.includes(d.name)).length }))
    .filter((d) => d.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  const distMax = Math.max(1, ...dist.map((d) => d.n));

  return (
    <div className="space-y-6">
      {error === "forbidden" && <p className="rounded-lg bg-red-50 p-3 font-semibold text-red-700 ring-1 ring-inset ring-red-200">هذه الصفحة للمدير فقط.</p>}
      <HeroSearch name={user.name} greeting={greeting()} today={formatLongToday()} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HomeStat
          href="/patients"
          label="المرضى النشطون"
          value={activePatients.length}
          unit="مريض"
          tone="brand"
          icon={Icons.users}
          meta={newPatients ? <Meta tone="green">+{newPatients} خلال آخر 30 يوماً</Meta> : <Meta>لا إضافات جديدة هذا الشهر</Meta>}
          cta="قائمة المرضى"
        />
        <HomeStat
          href={overdue ? "/patients?view=overdue" : "/patients?view=today"}
          label="بحاجة إلى صرف"
          value={toDispense}
          unit="مريض"
          tone={overdue ? "red" : "amber"}
          icon={Icons.pill}
          meta={
            toDispense === 0 ? (
              <Meta tone="green">لا أحد مستحق اليوم</Meta>
            ) : overdue ? (
              <Meta tone="red">منهم {overdue} متأخر عن موعده</Meta>
            ) : (
              <Meta tone="amber">{dueToday} مستحق اليوم</Meta>
            )
          }
          cta="عرض المستحقين"
        />
        <HomeStat
          href="/messages/manual"
          label="تذكيرات اليوم"
          value={due.length}
          unit="تذكير"
          tone="amber"
          icon={Icons.bell}
          meta={due.length ? <Meta tone="amber">جاهزة للإرسال الآن</Meta> : <Meta tone="green">لا تذكيرات معلّقة</Meta>}
          cta="رسائل اليوم"
        />
        <HomeStat
          href={failed ? "/messages?view=failed" : "/messages"}
          label="رسائل أُرسلت اليوم"
          value={sentToday}
          unit="رسالة"
          tone="sky"
          icon={Icons.chat}
          meta={
            failed ? (
              <Meta tone="red">{failed} فشلت خلال الأسبوع</Meta>
            ) : queued ? (
              <Meta tone="amber">{queued} في الانتظار</Meta>
            ) : (
              <Meta tone="green">لا رسائل عالقة</Meta>
            )
          }
          cta="سجل الرسائل"
        />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          {/* ================= قائمة صرف اليوم ================= */}
          <Panel
            title="قائمة صرف اليوم"
            hint="المتأخرون أولاً، ثم مستحقو اليوم"
            count={queue.length}
            icon={<><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /><path d="M9 14l2 2 4-4" /></>}
            action={queue.length > 6 ? <Link href="/patients?view=overdue" className="text-xs font-bold text-brand-700 hover:underline">عرض الكل ←</Link> : undefined}
          >
            {queue.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
                  <Icon className="h-7 w-7"><path d="M20 6L9 17l-5-5" /></Icon>
                </span>
                <p className="mt-2 font-extrabold text-gray-900">لا أحد مستحق للصرف اليوم</p>
                <p className="text-sm text-gray-500">{weekTotal ? `${weekTotal} مريض موعدهم خلال الأيام القادمة.` : "كل المرضى أدويتهم تكفيهم."}</p>
              </div>
            ) : (
              <ul className="-mx-4 divide-y divide-gray-100 sm:-mx-5">
                {queue.slice(0, 6).map((r) => {
                  const st = STATE_STYLES[r.info.state];
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-gray-50/70 sm:px-5">
                      <span className={`h-9 w-1 shrink-0 rounded-full ${st.dot}`} />
                      <Thumb src={r.photoUrl} alt={r.fullName} className="h-10 w-10 shrink-0 text-xs ring-1 ring-gray-200" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/patients/${r.id}`} className="block truncate font-extrabold text-gray-900 hover:text-brand-700">{r.fullName}</Link>
                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                          <span className="font-bold text-brand-700" dir="ltr">{r.cardNumber}</span>
                          <span className="text-gray-300">·</span>
                          <span>{r._count.medications} دواء</span>
                        </p>
                      </div>
                      <span className={`hidden shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold ring-1 ring-inset sm:inline-flex ${st.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {refillLabel(r.info)}
                      </span>
                      {r._count.medications > 0 ? (
                        <form action={dispenseAction}>
                          <input type="hidden" name="patientId" value={r.id} />
                          <SubmitButton
                            className="btn h-9 bg-brand-600 px-3 text-xs text-white hover:bg-brand-700"
                            pendingText="..."
                            confirmTitle="تسجيل صرف الأدوية"
                            confirm={`سيتم تسجيل صرف كل أدوية ${r.fullName} المنتظمة اليوم بكمياتها المعتادة.`}
                            confirmLabel="تسجيل الصرف"
                          >
                            <Icon className="h-3.5 w-3.5"><path d="M20 6L9 17l-5-5" /></Icon>
                            صرف
                          </SubmitButton>
                        </form>
                      ) : (
                        <Link href={`/patients/${r.id}#medications`} className="btn-secondary h-9 px-3 text-xs">أضف أدوية</Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* ================= الأسبوع القادم ================= */}
          <Panel
            title="مواعيد هذا الأسبوع"
            hint={`${weekTotal} مريض خلال 7 أيام`}
            icon={<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>}
            action={<Link href="/patients?view=soon" className="text-xs font-bold text-brand-700 hover:underline">التفاصيل ←</Link>}
          >
            <div className="grid h-44 grid-cols-7 items-end gap-2 sm:gap-3">
              {week.map((d) => (
                <div key={d.i} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className={`text-sm font-extrabold tabular-nums ${d.n ? "text-gray-900" : "text-gray-300"}`}>{d.n}</span>
                  <div className="flex min-h-0 w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-12 rounded-t-md transition-all ${d.i === 0 ? "bg-amber-400" : d.n ? "bg-brand-500" : "bg-gray-100"}`}
                      style={{ height: `${d.n ? Math.max(8, (d.n / weekMax) * 100) : 4}%` }}
                    />
                  </div>
                  <span className={`block h-5 w-full overflow-hidden whitespace-nowrap text-center text-[10px] font-bold leading-5 sm:text-[11px] ${d.i === 0 ? "text-amber-700" : "text-gray-500"}`}>{d.label}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <aside className="space-y-5">
          {/* ================= اختصارات ================= */}
          <div className="grid grid-cols-3 gap-2">
            <Tile href="/patients/new" label="مريض جديد" primary icon={<><circle cx="10" cy="8" r="4" /><path d="M3 21c0-4 3.1-7 7-7 1.5 0 2.9.4 4 1.2M19 15v6M16 18h6" /></>} />
            <Tile href="/messages/manual" label="رسائل اليوم" badge={due.length || undefined} icon={<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />} />
            <Tile href="/messages/campaigns" label="حملة" icon={<><path d="M3 11l18-8v18L3 13z" /><path d="M7 13v5a2 2 0 004 0v-4" /></>} />
            <Tile href="/medications" label="الأدوية" badge={meds} muted icon={<path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" />} />
            <Tile href="/messages/templates" label="القوالب" icon={<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>} />
            {isAdmin ? (
              <Tile href="/settings" label="الإعدادات" icon={<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>} />
            ) : (
              <Tile href="/messages" label="السجل" icon={<><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></>} />
            )}
          </div>

          {/* ================= يحتاج انتباهك ================= */}
          <Panel title="يحتاج انتباهك" icon={<><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 003.4 0" /></>} tone="amber" compact>
            {alerts.length === 0 ? (
              <p className="flex items-center gap-2 py-1 text-sm font-semibold text-emerald-700">
                <Icon className="h-4 w-4"><path d="M20 6L9 17l-5-5" /></Icon>
                كل شيء على ما يرام
              </p>
            ) : (
              <ul className="space-y-1.5">
                {alerts.map((a) => (
                  <li key={a.text}>
                    <Link href={a.href} className={`group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-semibold ring-1 ring-inset transition ${ALERT[a.tone]}`}>
                      <Icon className="h-4 w-4 shrink-0">{a.icon}</Icon>
                      <span className="min-w-0 flex-1">{a.text}</span>
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-50 transition group-hover:-translate-x-0.5 group-hover:opacity-100"><path d="M15 18l-6-6 6-6" /></Icon>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* ================= آخر الصرف ================= */}
          <Panel title="آخر عمليات الصرف" icon={<><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></>} compact>
            {recent.length === 0 ? (
              <p className="py-2 text-sm text-gray-400">لا يوجد صرف مسجّل بعد.</p>
            ) : (
              <ul className="space-y-3">
                {recent.map((d) => (
                  <li key={d.id} className="flex items-center gap-2.5">
                    <Thumb src={d.patient.photoUrl} alt={d.patient.fullName} className="h-8 w-8 shrink-0 text-[11px]" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/patients/${d.patient.id}`} className="block truncate text-sm font-bold text-gray-900 hover:text-brand-700">{d.patient.fullName}</Link>
                      <p className="truncate text-[11px] text-gray-500">
                        {d._count.items ? `${d._count.items} دواء` : "صرف"}
                        {d.user && ` · ${d.user.name}`}
                      </p>
                    </div>
                    <span className="shrink-0 text-end text-[11px] leading-4 text-gray-400">
                      {relativeDay(d.dispensedAt)}
                      <br />
                      {formatTime(d.dispensedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* ================= توزيع الأمراض ================= */}
          {dist.length > 0 && (
            <Panel title="المرضى حسب المرض" icon={<><path d="M19.5 12.6L12 20l-7.5-7.4A4.6 4.6 0 0112 6.6a4.6 4.6 0 017.5 6z" /><path d="M8 12h2l1-2 2 4 1-2h2" /></>} compact>
              <ul className="space-y-2.5">
                {dist.map((d) => {
                  const c = colorOf(colors.get(d.name));
                  return (
                    <li key={d.name}>
                      <Link href={`/patients?disease=${encodeURIComponent(d.name)}`} className="group block">
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-bold text-gray-700 group-hover:text-brand-700">
                            <span className={`h-2 w-2 rounded-full ${c.dot}`} />
                            {d.name}
                          </span>
                          <span className="font-extrabold tabular-nums text-gray-900">{d.n}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                          <div className={`h-full rounded-full ${c.dot}`} style={{ width: `${(d.n / distMax) * 100}%` }} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ---------- مكونات صغيرة ---------- */

const ALERT = {
  red: "bg-red-50 text-red-700 ring-red-100 hover:bg-red-100/70",
  amber: "bg-amber-50 text-amber-800 ring-amber-100 hover:bg-amber-100/70",
  sky: "bg-sky-50 text-sky-800 ring-sky-100 hover:bg-sky-100/70",
  gray: "bg-gray-50 text-gray-700 ring-gray-200 hover:bg-gray-100",
};

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

function Panel({
  title,
  hint,
  count,
  icon,
  action,
  tone = "brand",
  compact,
  children,
}: {
  title: string;
  hint?: string;
  count?: number;
  icon: ReactNode;
  action?: ReactNode;
  tone?: "brand" | "amber";
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="card p-0 sm:p-0">
      <header className={`flex items-center gap-3 border-b border-gray-100 px-4 sm:px-5 ${compact ? "py-3" : "py-3.5"}`}>
        <span className={`flex shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${compact ? "h-8 w-8" : "h-9 w-9"} ${tone === "amber" ? "bg-amber-50 text-amber-600 ring-amber-100" : "bg-brand-50 text-brand-700 ring-brand-100"}`}>
          <Icon className="h-4 w-4">{icon}</Icon>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`flex items-center gap-2 font-extrabold text-gray-900 ${compact ? "text-sm" : ""}`}>
            {title}
            {count !== undefined && <span className="rounded-md bg-gray-100 px-1.5 text-xs font-bold text-gray-500">{count}</span>}
          </h2>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
        {action}
      </header>
      <div className={compact ? "p-4" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

function Tile({ href, label, icon, badge, primary, muted }: { href: string; label: string; icon: ReactNode; badge?: number; primary?: boolean; muted?: boolean }) {
  return (
    <Link
      href={href}
      className={`group relative flex flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-3.5 text-center transition hover:-translate-y-0.5 hover:shadow-md ${
        primary ? "border-brand-600 bg-brand-600 text-white hover:bg-brand-700" : "border-gray-200 bg-white text-gray-700 hover:border-brand-200 hover:text-brand-700"
      }`}
    >
      <Icon className={`h-5 w-5 ${primary ? "" : "text-brand-600"}`}>{icon}</Icon>
      <span className="text-xs font-bold">{label}</span>
      {badge !== undefined && (
        <span
          className={`absolute end-1.5 top-1.5 min-w-5 rounded-full px-1.5 text-[10px] font-extrabold leading-5 tabular-nums ${
            muted ? "bg-gray-100 text-gray-600" : "bg-amber-500 text-white"
          }`}
        >
          {badge}
        </span>
      )}
    </Link>
  );
}
