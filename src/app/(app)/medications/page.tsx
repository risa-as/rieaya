import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { deleteMedication, restoreMedication } from "@/app/actions/medications";
import { SubmitButton } from "@/components/action-form";
import { MedicationForm } from "@/components/medication-form";
import { requireUser } from "@/lib/auth";
import { MED_FORMS } from "@/lib/constants";
import { db } from "@/lib/db";
import { fmt } from "@/lib/supply-math";
import { Select } from "@/components/select";

export const metadata: Metadata = { title: "مكتبة الأدوية" };

const VIEWS = {
  all: "الكل",
  nopack: "بدون محتوى عبوة",
  noimage: "بدون صورة",
  unused: "غير مستخدمة",
  hidden: "المخفية",
} as const;
type View = keyof typeof VIEWS;

export default async function MedicationsPage({ searchParams }: PageProps<"/medications">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const form = typeof sp.form === "string" ? sp.form : "";
  // توافق مع الرابط القديم ?hidden=1
  const view: View = sp.hidden === "1" ? "hidden" : typeof sp.view === "string" && sp.view in VIEWS ? (sp.view as View) : "all";

  const search: Prisma.MedicationWhereInput = {
    ...(q
      ? { OR: [{ tradeName: { contains: q, mode: "insensitive" } }, { scientificName: { contains: q, mode: "insensitive" } }, { strength: { contains: q, mode: "insensitive" } }] }
      : {}),
    ...(form ? { form } : {}),
  };
  const viewWhere: Record<View, Prisma.MedicationWhereInput> = {
    all: { active: true },
    nopack: { active: true, packSize: null },
    noimage: { active: true, imageUrl: null },
    unused: { active: true, patients: { none: {} } },
    hidden: { active: false },
  };

  const [meds, ...counts] = await Promise.all([
    db.medication.findMany({
      where: { ...search, ...viewWhere[view] },
      orderBy: { tradeName: "asc" },
      include: { _count: { select: { patients: true } } },
    }),
    ...(Object.keys(VIEWS) as View[]).map((v) => db.medication.count({ where: { ...search, ...viewWhere[v] } })),
  ]);
  const count = Object.fromEntries((Object.keys(VIEWS) as View[]).map((v, i) => [v, counts[i]])) as Record<View, number>;
  const [totalActive, withPack, inUse] = await Promise.all([
    db.medication.count({ where: { active: true } }),
    db.medication.count({ where: { active: true, packSize: { not: null } } }),
    db.medication.count({ where: { active: true, patients: { some: {} } } }),
  ]);
  const filtered = Boolean(q || form);
  const libraryEmpty = totalActive === 0 && !filtered && view === "all";

  const href = (v: View) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (form) p.set("form", form);
    if (v !== "all") p.set("view", v);
    const s = p.toString();
    return s ? `/medications?${s}` : "/medications";
  };

  return (
    <div className="space-y-5">
      {/* العنوان */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Icon className="h-6 w-6"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
          </span>
          <div>
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">مكتبة الأدوية</h1>
            <p className="mt-0.5 text-sm text-gray-500">أضف الدواء مرة واحدة مع صورته، ثم اختره لأي مريض.</p>
          </div>
        </div>
        <a href="/medications?add=1#add" className="btn-primary h-11 px-5">
          <Icon className="h-4 w-4"><path d="M12 5v14M5 12h14" /></Icon>
          دواء جديد
        </a>
      </div>

      {/* ملخص */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="brand" value={totalActive} label="دواء في المكتبة" icon={<path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" />} />
        <Stat tone="sky" value={inUse} label="مستخدمة لدى مرضى" icon={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 010 6.8M18.5 14.4c1.8.8 3 2.9 3 5.6" /></>} />
        <Stat tone="green" value={withPack} label="جاهزة لحساب الأيام" icon={<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M10 2h4" /></>} />
        <Stat
          tone={totalActive - withPack ? "amber" : "gray"}
          value={totalActive - withPack}
          label="ينقصها محتوى العبوة"
          href={totalActive - withPack ? "/medications?view=nopack" : undefined}
          icon={<><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></>}
        />
      </section>

      {/* إضافة دواء */}
      <details id="add" className="group/add card scroll-mt-24 p-0 sm:p-0" open={libraryEmpty || sp.add === "1"}>
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 transition group-open/add:bg-brand-600 group-open/add:text-white group-open/add:ring-brand-600">
            <Icon className="h-[18px] w-[18px] transition group-open/add:rotate-45"><path d="M12 5v14M5 12h14" /></Icon>
          </span>
          <div className="flex-1">
            <p className="font-extrabold text-gray-900">إضافة دواء جديد</p>
            <p className="text-xs text-gray-500">الاسم والصورة ومحتوى العبوة</p>
          </div>
          <Icon className="h-4 w-4 text-gray-400 transition group-open/add:rotate-180"><path d="M6 9l6 6 6-6" /></Icon>
        </summary>
        <div className="border-t border-gray-100 p-4 sm:p-5">
          <MedicationForm />
        </div>
      </details>

      {/* البحث والفلاتر */}
      <section className="card p-0 sm:p-0">
        <form className="flex flex-col gap-2 p-4 pb-3 sm:flex-row sm:gap-0">
          {view !== "all" && <input type="hidden" name="view" value={view} />}
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:gap-0 sm:overflow-hidden sm:rounded-lg sm:border sm:border-gray-300 sm:bg-white sm:focus-within:border-brand-600 sm:focus-within:ring-2 sm:focus-within:ring-brand-200">
            <label className="relative flex flex-1 items-center rounded-lg border border-gray-300 bg-white sm:rounded-none sm:border-0 sm:bg-transparent">
              <Icon className="pointer-events-none absolute start-3.5 h-5 w-5 text-gray-400"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Icon>
              <input name="q" defaultValue={q} placeholder="ابحث بالاسم التجاري أو العلمي أو التركيز" aria-label="بحث" className="h-11 w-full bg-transparent pe-3 ps-11 text-sm outline-none placeholder:text-gray-400" />
            </label>
            <span className="hidden w-px self-stretch bg-gray-200 sm:my-2 sm:block" />
            <div className="rounded-lg border border-gray-300 bg-white sm:w-44 sm:rounded-none sm:border-0 sm:bg-transparent">
              <Select
                name="form"
                defaultValue={form}
                autoSubmit
                ariaLabel="الشكل الدوائي"
                title="الشكل الدوائي"
                triggerClassName="flex h-11 w-full items-center gap-2 bg-transparent px-3.5 text-start text-sm outline-none"
                options={[{ value: "", label: "كل الأشكال" }, ...MED_FORMS.map((f) => ({ value: f, label: f }))]}
              />
            </div>
          </div>
          <div className="flex gap-2 sm:ms-2">
            <button className="btn-primary h-11 flex-1 px-6">بحث</button>
            {filtered && <Link href={view === "all" ? "/medications" : `/medications?view=${view}`} className="btn-secondary h-11">مسح</Link>}
          </div>
        </form>

        <nav className="flex gap-1 overflow-x-auto border-b border-gray-200 px-4 [scrollbar-width:none]">
          {(Object.keys(VIEWS) as View[]).map((v) => {
            const on = view === v;
            return (
              <Link
                key={v}
                href={href(v)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-bold transition ${on ? "border-brand-600 text-brand-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}
              >
                {VIEWS[v]}
                <span className={`rounded-md px-1.5 text-xs ${on ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-500"}`}>{count[v]}</span>
              </Link>
            );
          })}
        </nav>

        {meds.length === 0 ? (
          <div className="p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <Icon className="h-6 w-6"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
            </span>
            <p className="mt-3 font-bold text-gray-700">{filtered ? "لا توجد نتائج مطابقة" : libraryEmpty ? "المكتبة فارغة" : "لا توجد أدوية هنا"}</p>
            {libraryEmpty && <p className="text-sm text-gray-500">ابدأ بإضافة أول دواء من الأعلى.</p>}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-4 md:grid-cols-3 xl:grid-cols-4">
            {meds.map((m) => (
              <article key={m.id} className={`group relative flex flex-col overflow-hidden rounded-lg border bg-white transition hover:-translate-y-0.5 hover:shadow-md ${m.active ? "border-gray-200 hover:border-gray-300" : "border-dashed border-gray-300 opacity-80"}`}>
                <div className="relative flex h-36 items-center justify-center border-b border-gray-100 bg-gradient-to-b from-gray-50 to-white sm:h-40">
                  {m.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.imageUrl} alt={m.tradeName} className="h-full w-full object-contain p-3 transition group-hover:scale-[1.03]" loading="lazy" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-gray-300">
                      <Icon className="h-10 w-10"><path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" /></Icon>
                      <span className="text-[11px] font-semibold">بدون صورة</span>
                    </div>
                  )}
                  {m.form && <span className="absolute end-2 top-2 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-bold text-gray-600 ring-1 ring-gray-200">{m.form}</span>}
                  {m._count.patients > 0 && (
                    <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-md bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white" title="عدد المرضى">
                      <Icon className="h-3 w-3"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></Icon>
                      {m._count.patients}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3">
                  {/* الاسم كاملاً على سطرين كحد أقصى بارتفاع ثابت حتى تتساوى البطاقات */}
                  <p dir="ltr" className="line-clamp-2 min-h-[2.6em] break-words text-right text-[15px] font-extrabold leading-[1.3] text-gray-900" title={m.tradeName}>
                    {m.tradeName}
                  </p>
                  <p dir="ltr" className="mt-0.5 min-h-[1.25rem] truncate text-right text-xs text-gray-500" title={m.scientificName ?? undefined}>
                    {m.scientificName ?? "—"}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {m.strength && (
                      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-extrabold text-brand-700 ring-1 ring-inset ring-brand-100" dir="ltr">{m.strength}</span>
                    )}
                    {m.packSize ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-gray-50 px-2 py-0.5 text-[11px] font-bold text-gray-700 ring-1 ring-inset ring-gray-200">
                        <Icon className="h-3 w-3 text-gray-400"><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /></Icon>
                        العبوة: {fmt(m.packSize)} {m.packUnit ?? ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200">
                        محتوى العبوة غير مسجّل
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-3">
                    {m.active ? (
                      <div className="flex gap-1.5">
                        <Link href={`/medications/${m.id}/edit`} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-xs font-bold text-gray-600 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200">
                          <Icon className="h-3.5 w-3.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></Icon>
                          {m.packSize ? "تعديل" : "تعديل وإضافة العبوة"}
                        </Link>
                        <form action={deleteMedication}>
                          <input type="hidden" name="id" value={m.id} />
                          <SubmitButton
                            className="btn h-8 w-8 p-0 text-gray-400 ring-1 ring-inset ring-gray-200 hover:bg-red-50 hover:text-red-600 hover:ring-red-200"
                            ariaLabel={m._count.patients ? `إخفاء ${m.tradeName}` : `حذف ${m.tradeName}`}
                            pendingText="..."
                            tone="danger"
                            confirmTitle={m._count.patients ? `إخفاء ${m.tradeName}؟` : `حذف ${m.tradeName} نهائياً؟`}
                            confirm={
                              m._count.patients
                                ? `الدواء مستخدم لدى ${m._count.patients} مريض، لذلك سيُخفى من المكتبة ويبقى في ملفاتهم. يمكن إعادة تفعيله من تبويب «المخفية».`
                                : "سيُحذف الدواء وصورته نهائياً، ولا يمكن التراجع."
                            }
                            confirmLabel={m._count.patients ? "إخفاء" : "حذف نهائي"}
                          >
                            <Icon className="h-3.5 w-3.5"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" /></Icon>
                          </SubmitButton>
                        </form>
                      </div>
                    ) : (
                      <form action={restoreMedication}>
                        <input type="hidden" name="id" value={m.id} />
                        <SubmitButton className="btn h-8 w-full px-2 py-0 text-xs text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-50" pendingText="...">
                          إعادة تفعيل
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- مكونات ---------- */

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

const TONES = {
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  gray: "bg-gray-100 text-gray-400 ring-gray-200",
};

function Stat({ value, label, icon, tone, href }: { value: number; label: string; icon: ReactNode; tone: keyof typeof TONES; href?: string }) {
  const body = (
    <div className={`card flex h-full items-center gap-3 p-4 transition sm:p-4 ${href ? "hover:-translate-y-0.5 hover:shadow-md" : ""}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${TONES[tone]}`}>
        <Icon className="h-5 w-5">{icon}</Icon>
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-extrabold leading-none text-gray-900 tabular-nums">{value}</p>
        <p className="mt-1 text-xs font-semibold leading-tight text-gray-500">{label}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
