import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { CampaignStatus } from "@/generated/prisma/client";
import { cancelCampaign } from "@/app/actions/messages";
import { SubmitButton } from "@/components/action-form";
import { CampaignComposer } from "@/components/campaign-composer";
import { requireUser } from "@/lib/auth";
import { colorOf, getActiveDiseases } from "@/lib/diseases";
import { db } from "@/lib/db";
import { addDays, formatDate, formatTime, relativeDay } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { fillSample } from "@/lib/template";
import { createProvider } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "الحملات" };

const STATUS: Record<CampaignStatus, { label: string; badge: string; icon: ReactNode; iconBox: string }> = {
  SCHEDULED: {
    label: "مجدولة",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    iconBox: "bg-amber-50 text-amber-600 ring-amber-200",
    icon: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  },
  RUNNING: {
    label: "قيد الإرسال",
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
    iconBox: "bg-sky-50 text-sky-600 ring-sky-200",
    icon: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />,
  },
  COMPLETED: {
    label: "اكتملت",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    iconBox: "bg-emerald-50 text-emerald-600 ring-emerald-200",
    icon: <path d="M20 6L9 17l-5-5" />,
  },
  CANCELLED: {
    label: "ملغاة",
    badge: "bg-gray-100 text-gray-600 ring-gray-200",
    iconBox: "bg-gray-100 text-gray-400 ring-gray-200",
    icon: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>,
  },
};
const STATUS_KEYS = Object.keys(STATUS) as CampaignStatus[];

export default async function CampaignsPage({ searchParams }: PageProps<"/messages/campaigns">) {
  await requireUser();
  const sp = await searchParams;
  const filter = STATUS_KEYS.find((k) => k === sp.status);

  const reachableWhere = { active: true, whatsappOptIn: true, whatsapp: { not: null } } as const;
  const [campaigns, statusCounts, templates, settings, audience, diseaseList] = await Promise.all([
    db.campaign.findMany({ where: filter ? { status: filter } : {}, orderBy: { scheduledAt: "desc" }, take: 50, include: { createdBy: { select: { name: true } } } }),
    db.campaign.groupBy({ by: ["status"], _count: true }),
    db.messageTemplate.findMany({ orderBy: [{ category: "desc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
    getSettings(),
    db.patient.findMany({ where: reachableWhere, select: { id: true, fullName: true, cardNumber: true, diseases: true }, orderBy: { fullName: "asc" } }),
    getActiveDiseases(),
  ]);
  const [stats, sentAll] = await Promise.all([
    db.message.groupBy({ by: ["campaignId", "status"], where: { campaignId: { in: campaigns.map((c) => c.id) } }, _count: true }),
    db.message.groupBy({ by: ["status"], where: { campaignId: { not: null } }, _count: true }),
  ]);
  const statFor = (id: string, statuses: string[]) =>
    stats.filter((s) => s.campaignId === id && statuses.includes(s.status)).reduce((a, s) => a + s._count, 0);
  const countStatus = (s?: CampaignStatus) => statusCounts.filter((c) => !s || c.status === s).reduce((a, c) => a + c._count, 0);
  const sumAll = (ss: string[]) => sentAll.filter((s) => ss.includes(s.status)).reduce((a, s) => a + s._count, 0);

  const apiReady = createProvider(settings).isConfigured();
  const audienceDiseases = audience.map((p) => p.diseases);
  const diseases = diseaseList.map((d) => ({
    name: d.name,
    dot: colorOf(d.color).dot,
    count: audienceDiseases.filter((ds) => ds.includes(d.name)).length,
  }));
  const sample: Record<string, string> = {
    "{الاسم}": "أحمد جاسم محمد",
    "{الاسم_الأول}": "أحمد",
    "{الرقم}": "CH-00001",
    "{موعد_الاستلام}": formatDate(addDays(new Date(), 3)),
    "{الأدوية}": "Siofor، Concor",
    "{الصيدلية}": settings.pharmacyName,
    "{هاتف_الصيدلية}": settings.pharmacyPhone || "07xxxxxxxxx",
  };
  const delivered = sumAll(["DELIVERED", "READ"]);
  const finalApi = sumAll(["SENT", "DELIVERED", "READ", "FAILED"]);

  return (
    <div className="space-y-5">
      {/* ================= الرأس ================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <Icon className="h-6 w-6"><path d="M3 11l18-8v18L3 13z" /><path d="M7 13v5a2 2 0 004 0v-4" /></Icon>
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">الحملات</h1>
            <p className="mt-0.5 text-sm text-gray-500">رسالة واحدة لمجموعة من المرضى: تهاني، توعية، أو إعلان حسب المرض</p>
          </div>
        </div>
        <a href="#new" className="btn-primary h-10 lg:hidden">
          <Icon className="h-4 w-4"><path d="M12 5v14M5 12h14" /></Icon>
          حملة جديدة
        </a>
      </div>

      {/* ================= المؤشرات ================= */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi tone="brand" value={audience.length} label="مريض يمكن مراسلته" hint="لديهم واتساب ولم يوقفوا الرسائل" icon={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 7M21.5 20c0-3-1.8-5.2-4.5-5.8" /></>} />
        <Kpi tone="amber" value={countStatus("SCHEDULED")} label="حملة مجدولة" hint="بانتظار موعدها" icon={STATUS.SCHEDULED.icon} />
        <Kpi tone="sky" value={countStatus("RUNNING")} label="قيد الإرسال" hint={countStatus("RUNNING") ? "يُرسل الآن تدريجياً" : "لا يوجد إرسال حالياً"} icon={STATUS.RUNNING.icon} />
        <Kpi
          tone="green"
          value={sumAll(["SENT", "DELIVERED", "READ"])}
          label="رسالة أُرسلت عبر الحملات"
          hint={finalApi ? `وصل منها ${Math.round((delivered / finalApi) * 100)}%` : "منذ البداية"}
          icon={<path d="M2 13l4 4L14 7M10 15l2 2 10-10" />}
        />
      </div>

      {!apiReady && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-sm text-amber-900">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></Icon>
          <p>
            الحملات تُرسل تلقائياً عبر مزود الواتساب، وهو غير مُعد بعد.{" "}
            <Link href="/settings" className="font-bold underline underline-offset-4">اضبطه من الإعدادات ←</Link>
          </p>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* ================= قائمة الحملات ================= */}
        <section className="space-y-4">
          <nav className="flex flex-wrap gap-1" aria-label="حالة الحملة">
            {[{ key: undefined, label: "الكل" }, ...STATUS_KEYS.map((k) => ({ key: k, label: STATUS[k].label }))].map((t) => {
              const active = t.key === filter;
              return (
                <Link
                  key={t.key ?? "all"}
                  href={t.key ? `/messages/campaigns?status=${t.key}` : "/messages/campaigns"}
                  className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-bold transition ${active ? "bg-gray-900 text-white" : "text-gray-500 hover:bg-white hover:text-gray-800"}`}
                >
                  {t.label}
                  <span className={`rounded px-1.5 text-[11px] tabular-nums ${active ? "bg-white/20" : "bg-gray-200/70 text-gray-500"}`}>{countStatus(t.key)}</span>
                </Link>
              );
            })}
          </nav>

          {campaigns.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 py-14 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
                <Icon className="h-8 w-8"><path d="M3 11l18-8v18L3 13z" /><path d="M7 13v5a2 2 0 004 0v-4" /></Icon>
              </span>
              <p className="mt-3 text-lg font-extrabold text-gray-900">{filter ? "لا توجد حملات بهذه الحالة" : "لا توجد حملات بعد"}</p>
              <p className="max-w-sm text-sm text-gray-500">
                {filter ? "اختر حالة أخرى لعرض الحملات." : "أرسل تهنئة بمناسبة، أو توعية لمرضى السكري، أو أعلن عن خدمة جديدة لكل مرضاك برسالة واحدة."}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {campaigns.map((c) => {
                const st = STATUS[c.status];
                const read = statFor(c.id, ["READ"]);
                const deliveredOnly = statFor(c.id, ["DELIVERED"]);
                const sentOnly = statFor(c.id, ["SENT"]);
                const failed = statFor(c.id, ["FAILED"]);
                const queued = statFor(c.id, ["QUEUED", "SENDING"]);
                const cancelled = statFor(c.id, ["CANCELLED"]);
                const total = Math.max(c.totalCount, read + deliveredOnly + sentOnly + failed + queued + cancelled);
                const done = read + deliveredOnly + sentOnly;
                const pct = (n: number) => (total ? (n / total) * 100 : 0);
                const live = c.status === "SCHEDULED" || c.status === "RUNNING";
                return (
                  <li key={c.id} className="card overflow-hidden p-0 sm:p-0">
                    <div className="flex items-start gap-3 p-4 sm:p-5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${st.iconBox}`}>
                        <Icon className={`h-5 w-5 ${c.status === "RUNNING" ? "animate-pulse" : ""}`}>{st.icon}</Icon>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-extrabold text-gray-900">{c.title}</h2>
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${st.badge}`}>{st.label}</span>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500">
                          <span className="inline-flex items-center gap-1">
                            <Icon className="h-3.5 w-3.5"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>
                            {c.status === "SCHEDULED" ? "تبدأ " : ""}
                            {relativeDay(c.scheduledAt)} · {formatTime(c.scheduledAt)}
                          </span>
                          {c.createdBy && <span>· بواسطة {c.createdBy.name}</span>}
                        </p>
                      </div>
                      {live && (
                        <form action={cancelCampaign}>
                          <input type="hidden" name="id" value={c.id} />
                          <SubmitButton
                            className="btn h-8 px-2.5 py-0 text-xs text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50"
                            pendingText="..."
                            tone="danger"
                            confirmTitle={`إيقاف حملة «${c.title}»؟`}
                            confirm={c.status === "RUNNING" ? `ستُلغى الرسائل التي لم تُرسل بعد (${queued}). ما أُرسل لا يمكن استرجاعه.` : "لن تُرسل الحملة في موعدها."}
                            confirmLabel="إيقاف الحملة"
                          >
                            <Icon className="h-3.5 w-3.5"><rect x="6" y="6" width="12" height="12" rx="1.5" /></Icon>
                            إيقاف
                          </SubmitButton>
                        </form>
                      )}
                    </div>

                    <div className="mx-4 rounded-lg bg-[#efeae2] p-2.5 ring-1 ring-inset ring-black/5 sm:mx-5">
                      <div className="ms-auto w-fit max-w-[95%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-[13px] leading-6 text-gray-900 shadow-sm">
                        <p className="line-clamp-3 whitespace-pre-wrap break-words">{fillSample(c.body, sample)}</p>
                      </div>
                    </div>

                    <div className="space-y-3 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-gray-400">إلى:</span>
                        {c.diseases.length ? (
                          c.diseases.map((d) => {
                            const color = diseaseList.find((x) => x.name === d)?.color;
                            return (
                              <span key={d} className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${colorOf(color).soft}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${colorOf(color).dot}`} />
                                {d}
                              </span>
                            );
                          })
                        ) : (
                          <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">كل المرضى</span>
                        )}
                      </div>

                      {c.status !== "SCHEDULED" && total > 0 ? (
                        <div>
                          <div className="flex h-2 overflow-hidden rounded-full bg-gray-100">
                            <div className="bg-green-600" style={{ width: `${pct(read)}%` }} />
                            <div className="bg-emerald-400" style={{ width: `${pct(deliveredOnly)}%` }} />
                            <div className="bg-sky-400" style={{ width: `${pct(sentOnly)}%` }} />
                            <div className="bg-red-500" style={{ width: `${pct(failed)}%` }} />
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                            <span className="font-extrabold text-gray-900">
                              {done} / {total} أُرسلت
                            </span>
                            <Legend dot="bg-green-600" label="قُرئت" n={read} />
                            <Legend dot="bg-emerald-400" label="وصلت" n={deliveredOnly} />
                            <Legend dot="bg-sky-400" label="أُرسلت" n={sentOnly} />
                            {queued > 0 && <Legend dot="bg-gray-300" label="بالانتظار" n={queued} />}
                            {failed > 0 && <Legend dot="bg-red-500" label="فشلت" n={failed} />}
                            {cancelled > 0 && <Legend dot="bg-gray-400" label="أُلغيت" n={cancelled} />}
                          </div>
                        </div>
                      ) : c.status === "SCHEDULED" ? (
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <Icon className="h-3.5 w-3.5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon>
                          ستبدأ تلقائياً {relativeDay(c.scheduledAt)} الساعة {formatTime(c.scheduledAt)}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ================= حملة جديدة ================= */}
        <aside id="new" className="card scroll-mt-24 p-0 sm:p-0">
          <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3.5 sm:px-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Icon className="h-[18px] w-[18px]"><path d="M12 5v14M5 12h14" /></Icon>
            </span>
            <div>
              <h2 className="font-extrabold text-gray-900">حملة جديدة</h2>
              <p className="text-xs text-gray-500">أربع خطوات وتصل رسالتك لكل المستهدفين</p>
            </div>
          </header>
          <div className="p-4 sm:p-5">
            <CampaignComposer
              diseases={diseases}
              audience={audience.map((p) => ({ id: p.id, name: p.fullName, card: p.cardNumber, diseases: p.diseases }))}
              templates={templates}
              sample={sample}
              apiReady={apiReady}
              rules={{
                minDelay: settings.sendMinDelaySeconds,
                maxDelay: settings.sendMaxDelaySeconds,
                windowStart: settings.sendWindowStart,
                windowEnd: settings.sendWindowEnd,
                dailyLimit: settings.dailyLimit,
              }}
            />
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

function Legend({ dot, label, n }: { dot: string; label: string; n: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label} <b className="tabular-nums text-gray-700">{n}</b>
    </span>
  );
}

const KPI_TONES = {
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
};

function Kpi({ tone, value, label, hint, icon }: { tone: keyof typeof KPI_TONES; value: number; label: string; hint: string; icon: ReactNode }) {
  return (
    <div className="card flex flex-col p-4 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-2xl font-extrabold leading-none tabular-nums text-gray-900">{value}</p>
          <p className="mt-1.5 text-xs font-bold leading-tight text-gray-600">{label}</p>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${KPI_TONES[tone]}`}>
          <Icon className="h-[18px] w-[18px]">{icon}</Icon>
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-4 text-gray-400">{hint}</p>
    </div>
  );
}
