import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { dispenseAction } from "@/app/actions/patients";
import { SubmitButton } from "@/components/action-form";
import { MissingBar } from "@/components/missing-bar";
import { Badge, Thumb } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { colorOf, getActiveDiseases } from "@/lib/diseases";
import { formatDate } from "@/lib/format";
import { missingData, refillInfo, refillLabel, SOON_DAYS, STATE_PRIORITY, STATE_STYLES, type Missing, type RefillInfo } from "@/lib/patient-status";

export const metadata: Metadata = { title: "المرضى" };

const VIEWS = {
  all: "الكل",
  overdue: "متأخرون",
  today: "اليوم",
  soon: "هذا الأسبوع",
  new: "لم يُصرف لهم",
  incomplete: "بيانات ناقصة",
  inactive: "موقوفون",
} as const;
type View = keyof typeof VIEWS;

const MAX_ROWS = 300;

type Row = Prisma.PatientGetPayload<{ include: { _count: { select: { medications: true } } } }> & {
  info: RefillInfo;
  missing: Missing[];
  incomplete: boolean;
};



function matches(view: View, r: Row) {
  switch (view) {
    case "overdue":
    case "today":
    case "soon":
    case "new":
      return r.info.state === view;
    case "incomplete":
      return r.incomplete;
    default:
      return true;
  }
}

export default async function PatientsPage({ searchParams }: PageProps<"/patients">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const disease = typeof sp.disease === "string" ? sp.disease : "";
  const view: View = typeof sp.view === "string" && sp.view in VIEWS ? (sp.view as View) : "all";

  const search: Prisma.PatientWhereInput = {
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { cardNumber: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { whatsapp: { contains: q.replace(/^0/, "") } },
          ],
        }
      : {}),
    ...(disease ? { diseases: { has: disease } } : {}),
  };

  // نجلب النشطين والموقوفين دائماً حتى تبقى عدادات كل الفلاتر صحيحة مهما كان الفلتر المختار
  const include = { _count: { select: { medications: true } } } as const;
  const [activePatients, inactivePatients, diseaseList, allDiseaseColors] = await Promise.all([
    db.patient.findMany({ where: { ...search, active: true }, include }),
    db.patient.findMany({ where: { ...search, active: false }, include }),
    getActiveDiseases(),
    db.disease.findMany({ select: { name: true, color: true } }),
  ]);
  const colors = new Map(allDiseaseColors.map((d) => [d.name, d.color]));

  const toRows = (list: typeof activePatients): Row[] =>
    list
      .map((p) => {
        const missing = missingData(p);
        return { ...p, info: refillInfo(p), missing, incomplete: missing.length > 0 };
      })
      .sort(
        (a, b) =>
          STATE_PRIORITY[a.info.state] - STATE_PRIORITY[b.info.state] ||
          (a.info.days ?? 0) - (b.info.days ?? 0) ||
          a.fullName.localeCompare(b.fullName, "ar"),
      );
  const rows = toRows(activePatients);
  const inactiveRows = toRows(inactivePatients);

  const count = (v: View) => (v === "inactive" ? inactiveRows.length : rows.filter((r) => matches(v, r)).length);
  const visible = view === "inactive" ? inactiveRows : rows.filter((r) => matches(view, r));
  const shown = visible.slice(0, MAX_ROWS);
  const filtered = Boolean(q || disease);

  const overdue = count("overdue");
  const today = count("today");
  const soon = count("soon");
  const incomplete = count("incomplete");

  const href = (v: View) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (disease) p.set("disease", disease);
    if (v !== "all") p.set("view", v);
    const s = p.toString();
    return s ? `/patients?${s}` : "/patients";
  };

  return (
    <div className="space-y-5">
      {/* العنوان */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <IconUsers />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">المرضى</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <b className="font-extrabold text-gray-900">{rows.length}</b> نشط
              </span>
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <span className="h-2 w-2 rounded-full bg-gray-300" />
                <b className="font-extrabold text-gray-900">{inactiveRows.length}</b> موقوف
              </span>
              {filtered && <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">نتائج البحث</span>}
            </div>
          </div>
        </div>
        <Link href="/patients/new" className="btn-primary h-11 px-5">
          <svg {...iconProps} className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
          مريض جديد
        </Link>
      </div>

      {/* ملخص ما يجب فعله */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Summary href={href("overdue")} active={view === "overdue"} tone="red" value={overdue} title="متأخرون عن الاستلام" hint="تواصل معهم اليوم" icon={<IconAlert />} />
          <Summary href={href("today")} active={view === "today"} tone="amber" value={today} title="مستحقون اليوم" hint="جهّز أدويتهم للصرف" icon={<IconBox />} />
          <Summary href={href("soon")} active={view === "soon"} tone="sky" value={soon} title={`خلال ${SOON_DAYS} أيام`} hint="يصلهم تذكير قبل الموعد" icon={<IconCalendar />} />
          <Summary href={href("incomplete")} active={view === "incomplete"} tone="gray" value={incomplete} title="بيانات ناقصة" hint="أدوية أو رقم واتساب أو الجنس" icon={<IconEdit />} />
        </section>

      {/* شريط الأولوية */}
      {view === "all" && overdue + today > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          <p className="font-semibold text-amber-900">
            <span className="font-extrabold">{overdue + today}</span> مريض يحتاج صرف الآن
            {overdue > 0 && <>، منهم{" "}<span className="font-extrabold text-red-700">{overdue} متأخر</span></>}. القائمة مرتبة حسب الأولوية.
          </p>
          <Link href="/messages/manual" className="font-bold text-amber-800 underline-offset-4 hover:underline">
            إرسال التذكيرات ←
          </Link>
        </div>
      )}

      {/* الفلاتر والبحث */}
      <section className="card space-y-4 p-0 sm:p-0">
        {/* شريط بحث موحّد: على الموبايل تنفصل العناصر في صفوف */}
        <form className="flex flex-col gap-2 p-4 pb-0 sm:flex-row sm:items-stretch sm:gap-0">
          {view !== "all" && <input type="hidden" name="view" value={view} />}
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:gap-0 sm:overflow-hidden sm:rounded-lg sm:border sm:border-gray-300 sm:bg-white sm:transition sm:focus-within:border-brand-600 sm:focus-within:ring-2 sm:focus-within:ring-brand-200">
            <label className="relative flex flex-1 items-center rounded-lg border border-gray-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200 sm:rounded-none sm:border-0 sm:bg-transparent sm:focus-within:ring-0">
              <svg {...iconProps} className="pointer-events-none absolute start-3.5 h-5 w-5 text-gray-400">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                name="q"
                defaultValue={q}
                className="h-11 w-full bg-transparent ps-11 pe-3 text-sm outline-none placeholder:text-gray-400"
                placeholder="ابحث بالاسم أو رقم الهوية أو الهاتف"
                aria-label="بحث"
              />
              {q && (
                <Link
                  href={`/patients?${new URLSearchParams({ ...(disease && { disease }), ...(view !== "all" && { view }) })}`}
                  className="me-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  aria-label="مسح البحث"
                >
                  <svg {...iconProps} className="h-4 w-4"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </Link>
              )}
            </label>
            <span className="hidden w-px self-stretch bg-gray-200 sm:my-2 sm:block" />
            <label className="relative flex items-center rounded-lg border border-gray-300 bg-white sm:w-48 sm:rounded-none sm:border-0 sm:bg-transparent">
              <svg {...iconProps} className="pointer-events-none absolute start-3.5 h-4 w-4 text-gray-400">
                <path d="M4 5h16l-6 8v6l-4-2v-4L4 5z" />
              </svg>
              <select
                name="disease"
                defaultValue={disease}
                className="h-11 w-full cursor-pointer appearance-none bg-transparent ps-10 pe-9 text-sm font-semibold text-gray-700 outline-none"
                aria-label="المرض"
              >
                <option value="">كل الأمراض</option>
                {diseaseList.map((d) => <option key={d.name}>{d.name}</option>)}
                {disease && !diseaseList.some((d) => d.name === disease) && <option>{disease}</option>}
              </select>
              <svg {...iconProps} className="pointer-events-none absolute end-3 h-4 w-4 text-gray-400">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </label>
          </div>
          <div className="flex gap-2 sm:ms-2">
            <button className="btn-primary h-11 flex-1 px-6">بحث</button>
            {filtered && (
              <Link href={view === "all" ? "/patients" : `/patients?view=${view}`} className="btn-secondary h-11">
                مسح الكل
              </Link>
            )}
          </div>
        </form>

        <nav className="flex gap-1 overflow-x-auto border-b border-gray-200 px-4 [scrollbar-width:none]">
          {(Object.keys(VIEWS) as View[]).map((v) => {
            const n = v === "all" ? rows.length : count(v);
            const on = view === v;
            return (
              <Link
                key={v}
                href={href(v)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-bold transition ${
                  on ? "border-brand-600 text-brand-700" : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                {VIEWS[v]}
                {(
                  <span className={`rounded-md px-1.5 text-xs ${on ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-500"}`}>{n}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {shown.length === 0 ? (
          <EmptyState view={view} filtered={filtered} />
        ) : (
          <>
            {/* جدول — شاشات كبيرة */}
            <div className="-mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-bold">
                    <th>المريض</th>
                    <th>الأمراض</th>
                    <th>الأدوية</th>
                    <th>آخر صرف</th>
                    <th>الاستلام القادم</th>
                    <th>واتساب</th>
                    <th className="w-px" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {shown.map((r) => (
                    <Fragment key={r.id}>
                    <tr className={`transition hover:bg-gray-50/70 ${r.missing.length ? "[&>td]:pb-2" : ""}`}>
                      <td className="px-4 py-3">
                        <Link href={`/patients/${r.id}`} className="flex items-center gap-3">
                          <Thumb src={r.photoUrl} alt={r.fullName} className="h-10 w-10 shrink-0 text-sm" />
                          <span className="min-w-0">
                            <span className="block truncate font-extrabold text-gray-900 hover:text-brand-700">{r.fullName}</span>
                            <span className="font-mono text-xs font-bold text-gray-400" dir="ltr">{r.cardNumber}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Diseases list={r.diseases} colors={colors} />
                      </td>
                      <td className="px-4 py-3">
                        {r._count.medications ? (
                          <span className="font-bold text-gray-700">{r._count.medications}</span>
                        ) : (
                          <Badge className="bg-orange-50 text-orange-700">لا توجد</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{r.lastDispensedAt ? formatDate(r.lastDispensedAt) : <span className="text-gray-300">—</span>}</td>
                      <td className="px-4 py-3">
                        <RefillBadge info={r.info} />
                        {r.info.dueAt && <span className="mt-0.5 block text-xs text-gray-400">{formatDate(r.info.dueAt)}</span>}
                      </td>
                      <td className="px-4 py-3">
                        <WhatsAppState whatsapp={r.whatsapp} optIn={r.whatsappOptIn} />
                      </td>
                      <td className="px-4 py-3">
                        <RowActions row={r} />
                      </td>
                    </tr>
                    {r.missing.length > 0 && (
                      <tr className="!border-t-0">
                        <td colSpan={7} className="px-4 pb-3 pt-0">
                          <MissingBar items={r.missing} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* بطاقات — موبايل */}
            <ul className="-mt-4 divide-y divide-gray-100 md:hidden">
              {shown.map((r) => (
                <li key={r.id} className="space-y-3 p-4">
                  <Link href={`/patients/${r.id}`} className="flex items-center gap-3">
                    <Thumb src={r.photoUrl} alt={r.fullName} className="h-11 w-11 shrink-0 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold text-gray-900">{r.fullName}</span>
                      <span className="font-mono text-xs font-bold text-gray-400" dir="ltr">{r.cardNumber}</span>
                    </span>
                    <RefillBadge info={r.info} />
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span>{r._count.medications ? `${r._count.medications} دواء` : <span className="font-bold text-orange-700">بدون أدوية</span>}</span>
                    <span>آخر صرف: {formatDate(r.lastDispensedAt)}</span>
                    <WhatsAppState whatsapp={r.whatsapp} optIn={r.whatsappOptIn} />
                  </div>
                  {r.diseases.length > 0 && <Diseases list={r.diseases} colors={colors} />}
                  {r.missing.length > 0 && <MissingBar items={r.missing} />}
                  <RowActions row={r} wide />
                </li>
              ))}
            </ul>

            {visible.length > MAX_ROWS && (
              <p className="border-t border-gray-100 p-3 text-center text-xs text-gray-500">
                يُعرض أول {MAX_ROWS} من {visible.length}. استخدم البحث لتضييق النتائج.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/* ---------- مكونات صغيرة ---------- */

const TONES = {
  red: { ring: "ring-red-300", icon: "bg-red-50 text-red-600", value: "text-red-600" },
  amber: { ring: "ring-amber-300", icon: "bg-amber-50 text-amber-600", value: "text-amber-600" },
  sky: { ring: "ring-sky-300", icon: "bg-sky-50 text-sky-600", value: "text-sky-700" },
  gray: { ring: "ring-gray-300", icon: "bg-gray-100 text-gray-500", value: "text-gray-700" },
};

function Summary({
  href,
  active,
  tone,
  value,
  title,
  hint,
  icon,
}: {
  href: string;
  active: boolean;
  tone: keyof typeof TONES;
  value: number;
  title: string;
  hint: string;
  icon: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <Link
      href={href}
      className={`card flex flex-col items-start gap-3 transition sm:flex-row hover:shadow-md ${active ? `ring-2 ${t.ring}` : ""} ${value === 0 ? "opacity-70" : ""}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${t.icon}`}>{icon}</span>
      <span className="min-w-0">
        <span className={`block text-2xl font-extrabold leading-none ${value ? t.value : "text-gray-400"}`}>{value}</span>
        <span className="mt-1.5 block text-sm font-bold text-gray-800">{title}</span>
        <span className="block text-xs text-gray-500">{hint}</span>
      </span>
    </Link>
  );
}

function RefillBadge({ info }: { info: RefillInfo }) {
  const s = STATE_STYLES[info.state];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold ring-1 ring-inset ${s.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {refillLabel(info)}
    </span>
  );
}

function Diseases({ list, colors }: { list: string[]; colors: Map<string, string> }) {
  if (!list.length) return <span className="text-gray-300">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {list.slice(0, 3).map((d) => (
        <span key={d} className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${colorOf(colors.get(d)).soft}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${colorOf(colors.get(d)).dot}`} />
          {d}
        </span>
      ))}
      {list.length > 3 && <Badge>+{list.length - 3}</Badge>}
    </div>
  );
}

function WhatsAppState({ whatsapp, optIn }: { whatsapp: string | null; optIn: boolean }) {
  if (!whatsapp) return <span className="text-xs font-semibold text-gray-400">لا يوجد رقم</span>;
  if (!optIn) return <span className="text-xs font-bold text-red-600">أوقف الرسائل</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      مفعّل
    </span>
  );
}

function RowActions({ row, wide = false }: { row: Row; wide?: boolean }) {
  const needsDispense = row.info.state === "overdue" || row.info.state === "today" || row.info.state === "soon" || row.info.state === "new";
  return (
    <div className={`flex items-center gap-2 ${wide ? "[&>*]:flex-1" : "justify-end"}`}>
      {row.active && needsDispense && row._count.medications > 0 && (
        <form action={dispenseAction} className="flex">
          <input type="hidden" name="patientId" value={row.id} />
          <SubmitButton
            className={`btn w-full whitespace-nowrap px-3 py-1.5 text-xs ${
              row.info.state === "overdue" || row.info.state === "today"
                ? "bg-brand-600 text-white hover:bg-brand-700"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
            pendingText="..."
            confirm={`تسجيل صرف أدوية ${row.fullName} الآن؟`}
          >
            تسجيل صرف
          </SubmitButton>
        </form>
      )}
      <Link href={`/patients/${row.id}`} className="btn whitespace-nowrap border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
        فتح الملف
      </Link>
    </div>
  );
}

function EmptyState({ view, filtered }: { view: View; filtered: boolean }) {
  const text: Record<View, string> = {
    all: "لا يوجد مرضى بعد.",
    overdue: "لا يوجد مرضى متأخرون. ممتاز 👌",
    today: "لا يوجد مرضى مستحقون اليوم.",
    soon: `لا يوجد استلام خلال ${SOON_DAYS} أيام.`,
    new: "كل المرضى لديهم صرف مسجّل.",
    incomplete: "بيانات كل المرضى مكتملة.",
    inactive: "لا يوجد مرضى موقوفون.",
  };
  return (
    <div className="-mt-4 p-10 text-center text-gray-500">
      <p>{filtered ? "لا توجد نتائج مطابقة للبحث." : text[view]}</p>
      {view === "all" && !filtered && (
        <Link href="/patients/new" className="btn-primary mt-4">+ أضف أول مريض</Link>
      )}
    </div>
  );
}

/* ---------- أيقونات ---------- */

const iconProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", className: "h-5 w-5", "aria-hidden": true } as const;

function IconUsers() {
  return (
    <svg {...iconProps} className="h-6 w-6">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.6a3.5 3.5 0 010 6.8M18.5 14.4c1.8.8 3 2.9 3 5.6" />
    </svg>
  );
}
function IconAlert() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5v.5" />
    </svg>
  );
}
function IconBox() {
  return (
    <svg {...iconProps}>
      <path d="M3 7l9-4 9 4-9 4-9-4z" />
      <path d="M3 7v10l9 4 9-4V7M12 11v10" />
    </svg>
  );
}
function IconCalendar() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}
function IconEdit() {
  return (
    <svg {...iconProps}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}
