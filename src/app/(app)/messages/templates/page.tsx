import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { Prisma, TemplateCategory } from "@/generated/prisma/client";
import { deleteTemplate } from "@/app/actions/messages";
import { SubmitButton } from "@/components/action-form";
import { ClearSavedParam, CopyButton, TemplateEditor } from "@/components/template-editor";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, formatDate } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { fillSample, TEMPLATE_VARIABLES } from "@/lib/template";

export const metadata: Metadata = { title: "قوالب الرسائل" };

const CATS: Record<TemplateCategory, { label: string; hint: string; tone: string; soft: string; icon: ReactNode }> = {
  REMINDER: {
    label: "تذكير",
    hint: "موعد الاستلام والأدوية",
    tone: "bg-amber-500",
    soft: "bg-amber-50 text-amber-700 ring-amber-200",
    icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3" /></>,
  },
  GENERAL: {
    label: "عامة",
    hint: "إشعارات ومتابعة",
    tone: "bg-sky-500",
    soft: "bg-sky-50 text-sky-700 ring-sky-200",
    icon: <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />,
  },
  MARKETING: {
    label: "مناسبات",
    hint: "تهاني وعروض",
    tone: "bg-violet-500",
    soft: "bg-violet-50 text-violet-700 ring-violet-200",
    icon: <><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7" /><path d="M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z" /></>,
  },
};
const CAT_KEYS = Object.keys(CATS) as TemplateCategory[];

export default async function TemplatesPage({ searchParams }: PageProps<"/messages/templates">) {
  await requireUser();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const cat = CAT_KEYS.find((k) => k === one(sp.cat));
  const q = one(sp.q).trim();
  const editId = one(sp.edit);
  const savedId = one(sp.saved);

  const where: Prisma.MessageTemplateWhereInput = {
    ...(cat ? { category: cat } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { body: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [templates, counts, settings, editing] = await Promise.all([
    db.messageTemplate.findMany({ where, orderBy: [{ category: "asc" }, { createdAt: "desc" }] }),
    db.messageTemplate.groupBy({ by: ["category"], _count: true }),
    getSettings(),
    editId ? db.messageTemplate.findUnique({ where: { id: editId } }) : null,
  ]);
  const countOf = (c?: TemplateCategory) => counts.filter((x) => !c || x.category === c).reduce((s, x) => s + x._count, 0);
  const total = countOf();

  // بيانات مثال للمعاينة
  const sample: Record<string, string> = {
    "{الاسم}": "أحمد جاسم محمد",
    "{الاسم_الأول}": "أحمد",
    "{الرقم}": "CH-00001",
    "{موعد_الاستلام}": formatDate(addDays(new Date(), 3)),
    "{الأدوية}": "Siofor، Concor",
    "{الصيدلية}": settings.pharmacyName,
    "{هاتف_الصيدلية}": settings.pharmacyPhone || "07xxxxxxxxx",
  };
  const href = (o: { cat?: string | null; q?: string }) => {
    const p = new URLSearchParams();
    const c = o.cat === undefined ? cat : o.cat;
    const qq = o.q ?? q;
    if (c) p.set("cat", c);
    if (qq) p.set("q", qq);
    const s = p.toString();
    return s ? `/messages/templates?${s}` : "/messages/templates";
  };

  return (
    <div className="space-y-5">
      {savedId && <ClearSavedParam />}
      {/* ================= الرأس ================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Icon className="h-6 w-6"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></Icon>
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">قوالب الرسائل</h1>
            <p className="mt-0.5 text-sm text-gray-500">رسائل جاهزة تُملأ ببيانات كل مريض تلقائياً عند الإرسال</p>
          </div>
        </div>
        <a href="#editor" className="btn-primary h-10 lg:hidden">
          <Icon className="h-4 w-4"><path d="M12 5v14M5 12h14" /></Icon>
          قالب جديد
        </a>
      </div>

      {/* ================= الأنواع ================= */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CatCard href={href({ cat: null })} active={!cat} label="كل القوالب" hint="جاهزة للاستخدام" value={total} soft="bg-brand-50 text-brand-700 ring-brand-100" icon={<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>} />
        {CAT_KEYS.map((k) => (
          <CatCard key={k} href={href({ cat: k })} active={cat === k} label={CATS[k].label} hint={CATS[k].hint} value={countOf(k)} soft={CATS[k].soft} icon={CATS[k].icon} />
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* ================= القائمة ================= */}
        <section className="space-y-4">
          <form action="/messages/templates" className="flex gap-2">
            {cat && <input type="hidden" name="cat" value={cat} />}
            <label className="flex h-11 flex-1 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
              <Icon className="h-4 w-4 shrink-0 text-gray-400"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></Icon>
              <input name="q" defaultValue={q} placeholder="ابحث في أسماء القوالب ونصوصها..." className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
              {q && (
                <Link href={href({ q: "" })} className="text-gray-400 hover:text-gray-700" aria-label="مسح البحث">
                  <Icon className="h-4 w-4"><path d="M18 6L6 18M6 6l12 12" /></Icon>
                </Link>
              )}
            </label>
            <button type="submit" className="btn-secondary h-11 px-4">بحث</button>
          </form>

          {templates.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <Icon className="h-7 w-7"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></Icon>
              </span>
              <p className="mt-2 text-lg font-extrabold text-gray-900">{q || cat ? "لا توجد قوالب مطابقة" : "لا توجد قوالب بعد"}</p>
              <p className="text-sm text-gray-500">{q || cat ? "جرّب نوعاً آخر أو امسح البحث." : "أنشئ أول قالب من النموذج، وسيظهر هنا جاهزاً للإرسال."}</p>
              {(q || cat) && <Link href="/messages/templates" className="btn-secondary mt-2 h-9 text-xs">عرض كل القوالب</Link>}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {templates.map((t) => {
                const c = CATS[t.category];
                const vars = TEMPLATE_VARIABLES.filter((v) => t.body.includes(v.key));
                const active = editing?.id === t.id;
                const saved = savedId === t.id;
                return (
                  <article
                    key={t.id}
                    id={`tpl-${t.id}`}
                    className={`group flex scroll-mt-28 flex-col overflow-hidden rounded-lg border bg-white transition hover:shadow-md ${
                      active ? "border-brand-400 ring-2 ring-brand-100" : saved ? "saved-flash border-emerald-300" : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <header className="flex items-center gap-3 p-4 pb-3">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${c.soft}`}>
                        <Icon className="h-[18px] w-[18px]">{c.icon}</Icon>
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-extrabold text-gray-900">{t.name}</h2>
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
                          <span className={`h-1.5 w-1.5 rounded-full ${c.tone}`} />
                          {c.label} · {t.body.length} حرف
                        </p>
                      </div>
                      {active && <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">قيد التعديل</span>}
                      {saved && (
                        <span className="saved-badge inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Icon className="h-3 w-3"><path d="M20 6L9 17l-5-5" /></Icon>
                          تم الحفظ
                        </span>
                      )}
                    </header>

                    <div className="mx-4 rounded-lg bg-[#efeae2] p-2.5 ring-1 ring-inset ring-black/5">
                      <div className="ms-auto w-fit max-w-[95%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-[13px] leading-6 text-gray-900 shadow-sm">
                        <p className="line-clamp-4 whitespace-pre-wrap break-words">{fillSample(t.body, sample)}</p>
                      </div>
                    </div>

                    <div className="flex min-h-7 flex-wrap gap-1 px-4 pt-3">
                      {vars.length ? (
                        vars.map((v) => (
                          <span key={v.key} className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-inset ring-brand-100">
                            {v.label}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-gray-400">نص ثابت بدون بيانات المريض</span>
                      )}
                    </div>

                    <footer className="mt-auto flex items-center gap-1.5 p-4 pt-3">
                      <Link
                        href={`${href({})}${href({}).includes("?") ? "&" : "?"}edit=${t.id}#editor`}
                        className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-xs font-bold text-gray-600 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
                      >
                        <Icon className="h-3.5 w-3.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></Icon>
                        تعديل
                      </Link>
                      <CopyButton text={t.body} />
                      <form action={deleteTemplate}>
                        <input type="hidden" name="id" value={t.id} />
                        <SubmitButton
                          className="btn h-8 w-8 p-0 text-gray-400 ring-1 ring-inset ring-gray-200 hover:bg-red-50 hover:text-red-600 hover:ring-red-200"
                          ariaLabel={`حذف ${t.name}`}
                          pendingText="..."
                          tone="danger"
                          confirmTitle={`حذف قالب «${t.name}»؟`}
                          confirm="سيُحذف القالب نهائياً. الرسائل التي أُرسلت به سابقاً تبقى في السجل."
                          confirmLabel="حذف"
                        >
                          <Icon className="h-3.5 w-3.5"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" /></Icon>
                        </SubmitButton>
                      </form>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* ================= المحرر ================= */}
        <aside id="editor" className="card scroll-mt-24 p-0 sm:p-0 lg:sticky lg:top-24">
          <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3.5 sm:px-5">
            <span className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-inset ${editing ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-brand-50 text-brand-700 ring-brand-100"}`}>
              <Icon className="h-[18px] w-[18px]">
                {editing ? <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /> : <path d="M12 5v14M5 12h14" />}
              </Icon>
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-extrabold text-gray-900">{editing ? `تعديل «${editing.name}»` : "قالب جديد"}</h2>
              <p className="text-xs text-gray-500">{editing ? "عدّل النص وشاهد النتيجة مباشرة" : "اكتب الرسالة مرة واحدة واستخدمها دائماً"}</p>
            </div>
          </header>
          <div className="p-4 sm:p-5">
            <TemplateEditor key={editing?.id ?? "new"} template={editing ?? undefined} sample={sample} />
          </div>
        </aside>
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

function CatCard({ href, active, label, hint, value, soft, icon }: { href: string; active: boolean; label: string; hint: string; value: number; soft: string; icon: ReactNode }) {
  return (
    <Link
      href={href}
      className={`card flex items-center gap-3 p-3.5 transition sm:p-4 ${active ? "border-brand-400 ring-2 ring-brand-100" : "hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md"}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${soft}`}>
        <Icon className="h-5 w-5">{icon}</Icon>
      </span>
      <div className="min-w-0">
        <p className="text-xl font-extrabold leading-none tabular-nums text-gray-900">{value}</p>
        <p className="mt-1 truncate text-xs font-bold text-gray-700">{label}</p>
        <p className="truncate text-[11px] text-gray-400">{hint}</p>
      </div>
    </Link>
  );
}
