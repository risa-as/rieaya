import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { MessageSource, MessageStatus, Prisma } from "@/generated/prisma/client";
import { cancelAllQueued, cancelMessage, retryMessage } from "@/app/actions/messages";
import { SubmitButton } from "@/components/action-form";
import { Thumb } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { SOURCE_LABELS, STATUS_LABELS } from "@/lib/constants";
import { db } from "@/lib/db";
import { dateParts, daysAgo, formatDate, formatTime, relativeDay, startOfLocalDay } from "@/lib/format";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "سجل الرسائل" };

/* ---------- التبويبات ---------- */

const VIEWS: { key: string; label: string; statuses?: MessageStatus[] }[] = [
  { key: "all", label: "الكل" },
  { key: "pending", label: "في الانتظار", statuses: ["QUEUED", "SENDING"] },
  { key: "sent", label: "أُرسلت", statuses: ["SENT"] },
  { key: "delivered", label: "وصلت", statuses: ["DELIVERED"] },
  { key: "read", label: "قُرئت", statuses: ["READ"] },
  { key: "manual", label: "يدوية", statuses: ["MANUAL"] },
  { key: "failed", label: "فشلت أو أُلغيت", statuses: ["FAILED", "CANCELLED"] },
];

const SOURCES: { key: MessageSource; label: string; icon: ReactNode }[] = [
  { key: "REMINDER", label: "تذكير استلام", icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3" /></> },
  { key: "CAMPAIGN", label: "حملة جماعية", icon: <><path d="M3 11l18-8v18L3 13z" /><path d="M7 13v5a2 2 0 004 0v-4" /></> },
  { key: "SCHEDULE", label: "مجدولة", icon: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> },
  { key: "DIRECT", label: "مباشرة", icon: <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /> },
  { key: "TEST", label: "تجربة", icon: <path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 001.3 2h13.4a1.5 1.5 0 001.3-2L14 9V3" /> },
];

const PAGE = 60;

export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  await requireUser();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

  // دعم الروابط القديمة ?status=FAILED
  const legacy = one(sp.status);
  const viewKey = VIEWS.find((v) => v.key === one(sp.view))?.key ?? VIEWS.find((v) => v.statuses?.includes(legacy as MessageStatus))?.key ?? "all";
  const view = VIEWS.find((v) => v.key === viewKey)!;
  const source = SOURCES.find((s) => s.key === one(sp.source))?.key;
  const q = one(sp.q).trim();
  const limit = Math.min(1000, Math.max(PAGE, Number(one(sp.limit)) || PAGE));

  const base: Prisma.MessageWhereInput = {
    ...(source ? { source } : {}),
    ...(q
      ? {
          OR: [
            { body: { contains: q, mode: "insensitive" } },
            { phone: { contains: q.replace(/\D/g, "") || q } },
            { patient: { fullName: { contains: q, mode: "insensitive" } } },
            { patient: { cardNumber: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const where: Prisma.MessageWhereInput = { ...base, ...(view.statuses ? { status: { in: view.statuses } } : {}) };
  const since = daysAgo(30);

  const [messages, total, counts, monthCounts, queued] = await Promise.all([
    db.message.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { patient: { select: { id: true, fullName: true, cardNumber: true, photoUrl: true } }, createdBy: { select: { name: true } } },
    }),
    db.message.count({ where }),
    db.message.groupBy({ by: ["status"], where: base, _count: true }),
    db.message.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
    db.message.count({ where: { status: "QUEUED" } }),
  ]);
  const countOf = (list: typeof counts, statuses?: MessageStatus[]) =>
    list.filter((c) => !statuses || statuses.includes(c.status)).reduce((s, c) => s + c._count, 0);

  // مؤشرات آخر 30 يوماً
  const m30 = countOf(monthCounts);
  const delivered = countOf(monthCounts, ["DELIVERED", "READ"]);
  const read = countOf(monthCounts, ["READ"]);
  const failed = countOf(monthCounts, ["FAILED"]);
  const apiFinal = countOf(monthCounts, ["SENT", "DELIVERED", "READ", "FAILED"]);
  const deliveryRate = apiFinal ? Math.round((delivered / apiFinal) * 100) : null;
  const readRate = delivered ? Math.round((read / delivered) * 100) : null;

  const href = (o: { view?: string; source?: string | null; q?: string; limit?: number }) => {
    const p = new URLSearchParams();
    const v = o.view ?? viewKey;
    const s = o.source === undefined ? source : o.source;
    const qq = o.q ?? q;
    if (v !== "all") p.set("view", v);
    if (s) p.set("source", s);
    if (qq) p.set("q", qq);
    if (o.limit) p.set("limit", String(o.limit));
    const str = p.toString();
    return str ? `/messages?${str}` : "/messages";
  };

  // تجميع حسب اليوم
  const groups: { key: string; label: string; sub: string; items: typeof messages }[] = [];
  for (const m of messages) {
    const at = m.sentAt ?? m.createdAt;
    const key = startOfLocalDay(at).toISOString();
    let g = groups.at(-1);
    if (!g || g.key !== key) {
      const rel = relativeDay(at);
      const dp = dateParts(at);
      g = { key, label: rel === "اليوم" || rel === "أمس" ? rel : `${dp.weekday} ${dp.day} ${dp.month}`, sub: formatDate(at), items: [] };
      groups.push(g);
    }
    g.items.push(m);
  }

  return (
    <div className="space-y-5">
      {/* ================= الرأس ================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Icon className="h-6 w-6"><path d="M4 4h16v12H5.2L4 17.2V4z" /><path d="M8 9h8M8 12h5" /></Icon>
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">سجل الرسائل</h1>
            <p className="mt-0.5 text-sm text-gray-500">كل رسالة أُرسلت للمرضى: التذكيرات والحملات واليدوية، وحالة وصولها</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {queued > 0 && (
            <form action={cancelAllQueued}>
              <SubmitButton
                className="btn h-10 border border-red-200 bg-white text-red-600 hover:bg-red-50"
                pendingText="..."
                tone="danger"
                confirmTitle="إيقاف كل الرسائل المنتظرة؟"
                confirm={`سيتم إلغاء ${queued} رسالة لم تُرسل بعد، ولن تُرسل للمرضى.`}
                confirmLabel="إيقاف الكل"
              >
                <Icon className="h-4 w-4"><rect x="6" y="6" width="12" height="12" rx="1.5" /></Icon>
                إيقاف المنتظرة ({queued})
              </SubmitButton>
            </form>
          )}
          <Link href="/messages/manual" className="btn-primary h-10">
            <Icon className="h-4 w-4"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></Icon>
            رسائل اليوم
          </Link>
        </div>
      </div>

      {/* ================= المؤشرات ================= */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi tone="brand" label="رسالة خلال 30 يوماً" value={String(m30)} icon={<><path d="M4 4h16v12H5.2L4 17.2V4z" /><path d="M8 9h8M8 12h5" /></>} />
        <Kpi
          tone="sky"
          label="نسبة الوصول"
          value={deliveryRate === null ? "—" : `${deliveryRate}%`}
          bar={deliveryRate}
          hint={apiFinal ? `${delivered} من ${apiFinal} رسالة تلقائية` : "تظهر عند الإرسال التلقائي"}
          icon={<path d="M2 13l4 4L14 7M10 15l2 2 10-10" />}
        />
        <Kpi
          tone="green"
          label="نسبة القراءة"
          value={readRate === null ? "—" : `${readRate}%`}
          bar={readRate}
          hint={delivered ? `${read} قرأها المريض` : "من الرسائل الواصلة"}
          icon={<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>}
        />
        <Kpi
          tone={failed ? "red" : "gray"}
          label="فشلت"
          value={String(failed)}
          hint={failed ? "اضغط لعرضها وإعادة إرسالها" : "لا توجد رسائل فاشلة"}
          href={failed ? href({ view: "failed", source: null, q: "" }) : undefined}
          icon={<><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></>}
        />
      </div>

      {/* ================= البحث والتصفية ================= */}
      <section className="card space-y-4 p-3 sm:p-4">
        <form action="/messages" className="flex flex-col gap-2 sm:flex-row">
          {viewKey !== "all" && <input type="hidden" name="view" value={viewKey} />}
          <label className="flex h-11 flex-1 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
            <Icon className="h-4 w-4 shrink-0 text-gray-400"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></Icon>
            <input name="q" defaultValue={q} placeholder="ابحث بالاسم أو الهاتف أو نص الرسالة..." className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
            {q && (
              <Link href={href({ q: "" })} className="text-gray-400 hover:text-gray-700" aria-label="مسح البحث">
                <Icon className="h-4 w-4"><path d="M18 6L6 18M6 6l12 12" /></Icon>
              </Link>
            )}
          </label>
          <div className="flex gap-2">
            <label className="flex h-11 flex-1 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 sm:w-48 sm:flex-none">
              <Icon className="h-4 w-4 shrink-0 text-gray-400"><path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" /></Icon>
              <select name="source" defaultValue={source ?? ""} className="h-full min-w-0 flex-1 bg-transparent text-sm font-semibold text-gray-700 outline-none">
                <option value="">كل الأنواع</option>
                {SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
            <button type="submit" className="btn-primary h-11 px-5">بحث</button>
          </div>
        </form>

        <nav className="flex flex-wrap gap-1" aria-label="حالة الرسالة">
          {VIEWS.map((v) => {
            const active = v.key === viewKey;
            const n = countOf(counts, v.statuses);
            return (
              <Link
                key={v.key}
                href={href({ view: v.key })}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-bold transition ${
                  active ? "bg-gray-900 text-white" : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                }`}
              >
                {v.statuses && <StatusDot status={v.statuses[0]} />}
                {v.label}
                <span className={`rounded px-1.5 text-[11px] tabular-nums ${active ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>{n}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      {/* ================= القائمة ================= */}
      {messages.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
            <Icon className="h-7 w-7"><path d="M4 4h16v12H5.2L4 17.2V4z" /><path d="M8 9h8M8 12h5" /></Icon>
          </span>
          <p className="mt-2 text-lg font-extrabold text-gray-900">لا توجد رسائل</p>
          <p className="text-sm text-gray-500">{q || source || viewKey !== "all" ? "لا توجد نتائج تطابق التصفية الحالية." : "ستظهر هنا كل رسالة تُرسل للمرضى."}</p>
          {(q || source || viewKey !== "all") && <Link href="/messages" className="btn-secondary mt-2 h-9 text-xs">عرض كل الرسائل</Link>}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.key}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <h2 className="text-sm font-extrabold text-gray-900">{g.label}</h2>
                <span className="text-xs text-gray-400">{g.sub}</span>
                <span className="h-px flex-1 bg-gray-200" />
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-gray-500 ring-1 ring-inset ring-gray-200">{g.items.length} رسالة</span>
              </div>
              <ul className="overflow-hidden rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                {g.items.map((m) => {
                  const src = SOURCES.find((s) => s.key === m.source);
                  const bad = m.status === "FAILED" || m.status === "CANCELLED";
                  return (
                    <li key={m.id} className={`group flex gap-3 p-3.5 transition hover:bg-gray-50/70 sm:gap-4 sm:p-4 ${bad ? "bg-red-50/30" : ""}`}>
                      <Thumb src={m.patient?.photoUrl} alt={m.patient?.fullName ?? m.phone} className="h-10 w-10 shrink-0 text-xs ring-1 ring-gray-200" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {m.patient ? (
                            <Link href={`/patients/${m.patient.id}`} className="truncate font-extrabold text-gray-900 hover:text-brand-700">{m.patient.fullName}</Link>
                          ) : (
                            <span className="font-extrabold text-gray-500">مريض محذوف</span>
                          )}
                          <span className="text-xs text-gray-400" dir="ltr">{formatPhone(m.phone)}</span>
                          <span className="ms-auto flex items-center gap-1.5 text-xs text-gray-500">
                            {formatTime(m.sentAt ?? m.createdAt)}
                            <StatusTicks status={m.status} />
                          </span>
                        </div>

                        <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap break-words text-sm leading-6 text-gray-700">{m.body}</p>

                        {m.error && (
                          <p className="mt-2 flex items-start gap-1.5 rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-100">
                            <Icon className="mt-px h-3.5 w-3.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></Icon>
                            {m.error}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${STATUS_LABELS[m.status].className}`}>
                            <StatusDot status={m.status} />
                            {STATUS_LABELS[m.status].label}
                          </span>
                          {src && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">
                              <Icon className="h-3 w-3">{src.icon}</Icon>
                              {SOURCE_LABELS[m.source]}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                            {m.channel === "MANUAL" ? "واتساب يدوي" : m.provider ?? "تلقائي"}
                            {m.createdBy && ` · ${m.createdBy.name}`}
                          </span>

                          <span className="ms-auto flex gap-1.5">
                            {m.status === "QUEUED" && (
                              <form action={cancelMessage}>
                                <input type="hidden" name="id" value={m.id} />
                                <SubmitButton className="btn h-7 px-2.5 py-0 text-xs text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50" pendingText="...">
                                  <Icon className="h-3.5 w-3.5"><path d="M18 6L6 18M6 6l12 12" /></Icon>
                                  إلغاء
                                </SubmitButton>
                              </form>
                            )}
                            {m.status === "FAILED" && m.channel === "API" && (
                              <form action={retryMessage}>
                                <input type="hidden" name="id" value={m.id} />
                                <SubmitButton className="btn h-7 px-2.5 py-0 text-xs text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-50" pendingText="...">
                                  <Icon className="h-3.5 w-3.5"><path d="M3 12a9 9 0 0115.5-6.3L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.3L3 16M3 21v-5h5" /></Icon>
                                  إعادة الإرسال
                                </SubmitButton>
                              </form>
                            )}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <div className="flex flex-col items-center gap-2 pt-1 text-xs text-gray-500">
            <span>
              عرض {messages.length} من {total} رسالة
            </span>
            {total > messages.length && limit < 1000 && (
              <Link href={href({ limit: limit + PAGE })} scroll={false} className="btn-secondary h-9 text-xs">
                عرض المزيد
                <Icon className="h-3.5 w-3.5"><path d="M6 9l6 6 6-6" /></Icon>
              </Link>
            )}
          </div>
        </div>
      )}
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

const DOTS: Record<string, string> = {
  QUEUED: "bg-amber-500",
  SENDING: "bg-blue-500",
  SENT: "bg-sky-500",
  DELIVERED: "bg-emerald-500",
  READ: "bg-green-600",
  FAILED: "bg-red-500",
  CANCELLED: "bg-gray-400",
  MANUAL: "bg-violet-500",
};

function StatusDot({ status }: { status: string }) {
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOTS[status] ?? "bg-gray-400"}`} />;
}

/** علامات واتساب: ساعة للانتظار، ✓ أُرسلت، ✓✓ وصلت، ✓✓ زرقاء قُرئت */
function StatusTicks({ status }: { status: string }) {
  const label = STATUS_LABELS[status]?.label ?? status;
  if (status === "FAILED" || status === "CANCELLED")
    return <span title={label}><Icon className="h-4 w-4 text-red-500"><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></Icon></span>;
  if (status === "QUEUED" || status === "SENDING")
    return <span title={label}><Icon className="h-4 w-4 text-amber-500"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon></span>;
  if (status === "SENT" || status === "MANUAL")
    return <span title={label}><Icon className="h-4 w-4 text-gray-400"><path d="M5 13l4 4L19 7" /></Icon></span>;
  return (
    <span title={label}>
      <Icon className={`h-4 w-4 ${status === "READ" ? "text-sky-500" : "text-gray-400"}`}><path d="M2 13l4 4L14 7M10 15l2 2 10-10" /></Icon>
    </span>
  );
}

const KPI_TONES = {
  brand: { icon: "bg-brand-50 text-brand-700 ring-brand-100", bar: "bg-brand-500" },
  sky: { icon: "bg-sky-50 text-sky-600 ring-sky-100", bar: "bg-sky-500" },
  green: { icon: "bg-emerald-50 text-emerald-600 ring-emerald-100", bar: "bg-emerald-500" },
  red: { icon: "bg-red-50 text-red-600 ring-red-100", bar: "bg-red-500" },
  gray: { icon: "bg-gray-100 text-gray-500 ring-gray-200", bar: "bg-gray-400" },
};

function Kpi({ tone, label, value, hint, bar, href, icon }: { tone: keyof typeof KPI_TONES; label: string; value: string; hint?: string; bar?: number | null; href?: string; icon: ReactNode }) {
  const t = KPI_TONES[tone];
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-2xl font-extrabold leading-none tabular-nums text-gray-900">{value}</p>
          <p className="mt-1.5 text-xs font-bold leading-tight text-gray-600">{label}</p>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${t.icon}`}>
          <Icon className="h-[18px] w-[18px]">{icon}</Icon>
        </span>
      </div>
      {bar !== undefined && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
          <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${bar ?? 0}%` }} />
        </div>
      )}
      {hint && <p className="mt-2 text-[11px] leading-4 text-gray-400">{hint}</p>}
    </>
  );
  const cls = "card flex flex-col p-4 sm:p-4";
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
