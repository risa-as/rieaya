import type { Metadata } from "next";
import { cancelCampaign, createCampaign } from "@/app/actions/messages";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DateTimeField } from "@/components/datetime-field";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { VariableChips } from "@/components/variable-chips";
import { requireUser } from "@/lib/auth";
import { CAMPAIGN_STATUS_LABELS } from "@/lib/constants";
import { colorOf, getActiveDiseases } from "@/lib/diseases";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { createProvider } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "الرسائل الجماعية" };

export default async function CampaignsPage() {
  await requireUser();
  const [campaigns, templates, settings, reachable, diseaseList] = await Promise.all([
    db.campaign.findMany({ orderBy: { scheduledAt: "desc" }, take: 50 }),
    db.messageTemplate.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
    db.patient.count({ where: { active: true, whatsappOptIn: true, whatsapp: { not: null } } }),
    getActiveDiseases(),
  ]);
  const stats = await db.message.groupBy({
    by: ["campaignId", "status"],
    where: { campaignId: { in: campaigns.map((c) => c.id) } },
    _count: true,
  });
  const statFor = (id: string, statuses: string[]) =>
    stats.filter((s) => s.campaignId === id && statuses.includes(s.status)).reduce((a, s) => a + s._count, 0);
  const apiReady = createProvider(settings).isConfigured();

  return (
    <>
      <PageHeader title="الرسائل الجماعية المجدولة" subtitle={`${reachable} مريض يمكن مراسلتهم`} />

      {!apiReady && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          ⚠️ الرسائل الجماعية تُرسل عبر الـ API. اضبط مزود الواتساب (Green API) من صفحة الإعدادات أولاً.
        </p>
      )}

      <section className="card mb-6">
        <h2 className="mb-3 font-extrabold text-brand-800">حملة جديدة</h2>
        <ActionForm action={createCampaign} resetOnSuccess className="space-y-3">
          <div>
            <label className="label">عنوان الحملة (للتنظيم فقط)</label>
            <input name="title" className="input" placeholder="تهنئة العيد" required />
          </div>
          {templates.length > 0 && (
            <p className="text-xs text-gray-500">القوالب المحفوظة: {templates.map((t) => t.name).join("، ")} — انسخ النص من صفحة القوالب.</p>
          )}
          <div>
            <label className="label">نص الرسالة</label>
            <textarea id="campaign-body" name="body" className="input min-h-32" required placeholder="مرحباً {الاسم}، ..." />
            <div className="mt-2"><VariableChips target="campaign-body" /></div>
            <p className="mt-1 text-xs text-gray-500">💡 استخدم {"{الاسم}"} حتى تكون كل رسالة مختلفة — هذا يقلل خطر حظر الرقم.</p>
          </div>
          <div>
            <label className="label">إرسال إلى (اتركها فارغة = الجميع)</label>
            <div className="flex flex-wrap gap-2">
              {diseaseList.map((d) => (
                <label key={d.name} className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-bold text-gray-600 ring-1 ring-inset ring-gray-200 transition hover:bg-gray-50 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800 has-[:checked]:ring-brand-500">
                  <input type="checkbox" name="diseases" value={d.name} className="accent-brand-600" />
                  <span className={`h-2 w-2 rounded-full ${colorOf(d.color).dot}`} />
                  {d.name}
                </label>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">وقت الإرسال</label>
              <DateTimeField name="scheduledAt" />
            </div>
          </div>
          <p className="text-xs text-gray-500">
            سيتم الإرسال بفاصل {settings.sendMinDelaySeconds}–{settings.sendMaxDelaySeconds} ثانية بين كل رسالة، بين الساعة {settings.sendWindowStart}:00 و {settings.sendWindowEnd}:00، وبحد أقصى {settings.dailyLimit} رسالة يومياً.
          </p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton name="when" value="scheduled">جدولة في الوقت المحدد</SubmitButton>
            <SubmitButton name="when" value="now" className="btn-secondary" confirm="بدء الإرسال الآن لكل المرضى المحددين؟">إرسال الآن</SubmitButton>
          </div>
        </ActionForm>
      </section>

      {campaigns.length === 0 ? (
        <Empty>لا توجد حملات بعد</Empty>
      ) : (
        <ul className="space-y-3">
          {campaigns.map((c) => {
            const st = CAMPAIGN_STATUS_LABELS[c.status];
            const sent = statFor(c.id, ["SENT", "DELIVERED", "READ"]);
            const failed = statFor(c.id, ["FAILED"]);
            const queued = statFor(c.id, ["QUEUED", "SENDING"]);
            return (
              <li key={c.id} className="card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-extrabold">{c.title}</p>
                    <Badge className={st.className}>{st.label}</Badge>
                  </div>
                  <span className="text-sm text-gray-500">{formatDateTime(c.scheduledAt)}</span>
                </div>
                <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-gray-600">{c.body}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-gray-600">
                    {c.diseases.length ? `الفئة: ${c.diseases.join("، ")}` : "الفئة: الجميع"}
                    {c.status !== "SCHEDULED" && ` · المجموع ${c.totalCount} · أُرسلت ${sent} · في الانتظار ${queued} · فشلت ${failed}`}
                  </span>
                  {(c.status === "SCHEDULED" || c.status === "RUNNING") && (
                    <form action={cancelCampaign}>
                      <input type="hidden" name="id" value={c.id} />
                      <SubmitButton className="text-sm font-bold text-red-600" pendingText="..." confirm="إلغاء الحملة والرسائل المتبقية؟">إلغاء</SubmitButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
