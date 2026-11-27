import type { Metadata } from "next";
import {
  createUserAction,
  resetPasswordAction,
  saveSettingsAction,
  sendTestAction,
  testProviderAction,
  toggleUserAction,
} from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DiseaseManager } from "@/components/disease-manager";
import { PhotoField, ToggleCard } from "@/components/form-fields";
import { ProviderFields } from "@/components/provider-fields";
import { Badge, PageHeader } from "@/components/ui";
import { VariableChips } from "@/components/variable-chips";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings, SECRET_KEYS } from "@/lib/settings";
import { PROVIDER_OPTIONS } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "الإعدادات" };

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [s, users] = await Promise.all([getSettings(), db.user.findMany({ orderBy: { createdAt: "asc" } })]);
  const secretsSet = Object.fromEntries(SECRET_KEYS.map((k) => [k, Boolean(s[k])]));
  const values = Object.fromEntries(Object.entries(s).filter(([k]) => !SECRET_KEYS.includes(k as never)).map(([k, v]) => [k, String(v)]));
  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const webhookUrl = `${appUrl}/api/whatsapp/webhook?token=${process.env.WEBHOOK_SECRET ? "WEBHOOK_SECRET" : "(غير مُعد)"}`;

  return (
    <>
      <PageHeader title="الإعدادات" />
      <ActionForm action={saveSettingsAction} className="space-y-5">
        <section id="card" className="card scroll-mt-24 space-y-5">
          <div>
            <h2 className="font-extrabold text-brand-800">الصيدلية وبطاقة الهوية</h2>
            <p className="mt-0.5 text-xs text-gray-500">هذه البيانات تظهر على وجهَي بطاقة المريض وفي الرسائل.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pharmacyName">اسم الصيدلية</label>
              <input id="pharmacyName" name="pharmacyName" className="input" defaultValue={s.pharmacyName} />
            </div>
            <div>
              <label className="label" htmlFor="pharmacyPhone">هاتف الصيدلية</label>
              <input id="pharmacyPhone" name="pharmacyPhone" className="input" dir="ltr" placeholder="07xxxxxxxxx" defaultValue={s.pharmacyPhone} />
            </div>
            <div>
              <label className="label" htmlFor="pharmacyAddress">العنوان</label>
              <input id="pharmacyAddress" name="pharmacyAddress" className="input" placeholder="بغداد، الكرادة، قرب ..." defaultValue={s.pharmacyAddress} />
            </div>
            <div>
              <label className="label" htmlFor="pharmacyHours">أوقات الدوام</label>
              <input id="pharmacyHours" name="pharmacyHours" className="input" placeholder="يومياً 9 صباحاً – 11 مساءً" defaultValue={s.pharmacyHours} />
            </div>
            <div className="sm:col-span-2">
              <span className="label">شعار الصيدلية</span>
              <PhotoField
                name="pharmacyLogo"
                current={s.pharmacyLogoUrl || null}
                fit="contain"
                placeholder="logo"
                title="شعار الصيدلية"
                emptyTitle="أضف شعار الصيدلية"
                description="يُفضّل PNG بخلفية شفافة وشكل مربع. يظهر في أعلى البطاقة."
              />
              {s.pharmacyLogoUrl && (
                <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-red-600">
                  <input type="checkbox" name="removeLogo" className="accent-red-600" />
                  حذف الشعار الحالي
                </label>
              )}
            </div>
          </div>

          <ToggleCard
            name="cardShowDiseases"
            defaultChecked={s.cardShowDiseases}
            title="إظهار الأمراض على البطاقة"
            description="مُطفأ افتراضياً للخصوصية: إذا ضاعت البطاقة لا تكشف أمراض صاحبها. الصيدلاني يراها عند المسح على أي حال."
            icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>}
          />

          <div>
            <label className="label" htmlFor="cardBackNote">إرشادات الوجه الخلفي</label>
            <textarea id="cardBackNote" name="cardBackNote" className="input min-h-24 text-sm" defaultValue={s.cardBackNote} />
            <p className="mt-1 text-xs text-gray-400">كل سطر يظهر كنقطة مستقلة (4 أسطر كحد أقصى).</p>
          </div>
        </section>

        <section className="card">
          <h2 className="mb-3 font-extrabold text-brand-800">مزود الواتساب</h2>
          <ProviderFields options={PROVIDER_OPTIONS} values={values} secretsSet={secretsSet} />
        </section>

        <section className="card grid gap-3 sm:grid-cols-3">
          <h2 className="font-extrabold text-brand-800 sm:col-span-3">حماية الرقم من الحظر</h2>
          <div>
            <label className="label">أقل فاصل بين الرسائل (ثانية)</label>
            <input name="sendMinDelaySeconds" type="number" className="input" dir="ltr" defaultValue={s.sendMinDelaySeconds} />
          </div>
          <div>
            <label className="label">أكبر فاصل (ثانية)</label>
            <input name="sendMaxDelaySeconds" type="number" className="input" dir="ltr" defaultValue={s.sendMaxDelaySeconds} />
          </div>
          <div>
            <label className="label">الحد اليومي للرسائل</label>
            <input name="dailyLimit" type="number" className="input" dir="ltr" defaultValue={s.dailyLimit} />
          </div>
          <div>
            <label className="label">بداية ساعات الإرسال</label>
            <input name="sendWindowStart" type="number" min={0} max={23} className="input" dir="ltr" defaultValue={s.sendWindowStart} />
          </div>
          <div>
            <label className="label">نهاية ساعات الإرسال</label>
            <input name="sendWindowEnd" type="number" min={1} max={24} className="input" dir="ltr" defaultValue={s.sendWindowEnd} />
          </div>
          <p className="self-end text-xs text-gray-500">الرسائل خارج الساعات تنتظر حتى صباح اليوم التالي.</p>
        </section>

        <section id="reminders" className="card scroll-mt-24 space-y-3">
          <h2 className="font-extrabold text-brand-800">تذكير استلام الأدوية الشهرية</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["manual", "يدوي", "تظهر في «رسائل اليوم» وترسلها أنت"],
              ["auto", "آلي", "النظام يرسلها تلقائياً عبر الـ API"],
              ["off", "متوقف", "بدون تذكيرات"],
            ].map(([v, l, d]) => (
              <label key={v} className="flex cursor-pointer gap-2 rounded-xl border p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="radio" name="reminderMode" value={v} defaultChecked={s.reminderMode === v} className="accent-brand-600" />
                <span><b>{l}</b><br /><span className="text-xs text-gray-500">{d}</span></span>
              </label>
            ))}
          </div>
          <div>
            <label className="label">نص رسالة التذكير</label>
            <textarea id="reminder-tpl" name="reminderTemplate" className="input min-h-28" defaultValue={s.reminderTemplate} />
            <div className="mt-2"><VariableChips target="reminder-tpl" /></div>
          </div>
        </section>

        <SubmitButton className="btn-primary w-full sm:w-auto">حفظ الإعدادات</SubmitButton>
      </ActionForm>

      <div className="mt-6" id="diseases">
        <DiseaseManager />
      </div>

      <section className="card mt-6 space-y-4">
        <h2 className="font-extrabold text-brand-800">تجربة الاتصال</h2>
        <ActionForm action={testProviderAction}>
          <SubmitButton className="btn-secondary" pendingText="جارٍ الفحص...">فحص حالة المزود</SubmitButton>
        </ActionForm>
        <ActionForm action={sendTestAction} className="grid gap-2 sm:grid-cols-[200px_1fr_auto]">
          <input name="phone" className="input" dir="ltr" placeholder="07xxxxxxxxx" required />
          <input name="body" className="input" placeholder="نص رسالة التجربة (اختياري)" />
          <SubmitButton pendingText="جارٍ الإرسال...">إرسال تجربة</SubmitButton>
        </ActionForm>
        <div className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
          <p className="font-bold">عنوان الـ Webhook (لتتبع الوصول/القراءة واستقبال «إيقاف»):</p>
          <code className="mt-1 block break-all" dir="ltr">{webhookUrl}</code>
          <p className="mt-1">استبدل WEBHOOK_SECRET بالقيمة الموجودة في ملف .env. يحتاج أن يكون الموقع منشوراً على الإنترنت.</p>
        </div>
      </section>

      <section className="card mt-6 space-y-4">
        <h2 className="font-extrabold text-brand-800">المستخدمون</h2>
        <ul className="divide-y">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <b>{u.name}</b> <span className="text-sm text-gray-500" dir="ltr">@{u.username}</span>{" "}
                <Badge className={u.role === "ADMIN" ? "bg-brand-100 text-brand-800" : ""}>{u.role === "ADMIN" ? "مدير" : "موظف"}</Badge>{" "}
                {!u.active && <Badge className="bg-red-100 text-red-700">موقوف</Badge>}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <ActionForm action={resetPasswordAction} className="flex gap-1">
                  <input type="hidden" name="id" value={u.id} />
                  <input name="password" type="password" className="input w-40 py-1.5 text-sm" placeholder="كلمة مرور جديدة" autoComplete="new-password" />
                  <SubmitButton className="btn-secondary py-1.5" pendingText="...">تغيير</SubmitButton>
                </ActionForm>
                {u.id !== me.id && (
                  <form action={toggleUserAction}>
                    <input type="hidden" name="id" value={u.id} />
                    <SubmitButton className={u.active ? "btn-danger py-1.5" : "btn-primary py-1.5"} pendingText="...">{u.active ? "إيقاف" : "تفعيل"}</SubmitButton>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
        <ActionForm action={createUserAction} resetOnSuccess className="grid gap-2 sm:grid-cols-5">
          <input name="name" className="input" placeholder="الاسم" required />
          <input name="username" className="input" dir="ltr" placeholder="username" required />
          <input name="password" type="password" className="input" placeholder="كلمة المرور" autoComplete="new-password" required />
          <select name="role" className="input" defaultValue="STAFF">
            <option value="STAFF">موظف</option>
            <option value="ADMIN">مدير</option>
          </select>
          <SubmitButton>إضافة مستخدم</SubmitButton>
        </ActionForm>
      </section>
    </>
  );
}
