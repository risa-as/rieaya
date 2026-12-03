import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  createUserAction,
  saveSettingsAction,
  sendTestAction,
  testProviderAction,
  toggleUserAction,
} from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DiseaseManager } from "@/components/disease-manager";
import { PasswordDialog } from "@/components/password-dialog";
import { UserEditDialog } from "@/components/user-edit-dialog";
import { PhotoField, ToggleCard } from "@/components/form-fields";
import { ProviderFields } from "@/components/provider-fields";
import { VariableChips } from "@/components/variable-chips";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getSettings, SECRET_KEYS } from "@/lib/settings";
import { createProvider, PROVIDER_OPTIONS } from "@/lib/whatsapp";
import { Select } from "@/components/select";

export const metadata: Metadata = { title: "الإعدادات" };

/* أيقونات الأقسام */
const IC = {
  pharmacy: <><path d="M3 21h18M5 21V8l7-5 7 5v13" /><path d="M10 13h4M12 11v4" /></>,
  whatsapp: <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></>,
  bell: <><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 003.4 0" /></>,
  heart: <><path d="M19.5 12.6L12 20l-7.5-7.4A4.6 4.6 0 0112 6.6a4.6 4.6 0 017.5 6z" /><path d="M8 12h2l1-2 2 4 1-2h2" /></>,
  plug: <><path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 01-12 0V8zM12 18v4" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 7M21.5 20c0-3-1.8-5.2-4.5-5.8" /></>,
};

const SECTIONS = [
  { id: "card", label: "الصيدلية والبطاقة", icon: IC.pharmacy },
  { id: "whatsapp", label: "مزود الواتساب", icon: IC.whatsapp },
  { id: "safety", label: "حماية الرقم", icon: IC.shield },
  { id: "reminders", label: "تذكير الاستلام", icon: IC.bell },
  { id: "diseases", label: "الأمراض المزمنة", icon: IC.heart },
  { id: "test", label: "تجربة الاتصال", icon: IC.plug },
  { id: "users", label: "المستخدمون", icon: IC.users },
];

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [s, users] = await Promise.all([getSettings(), db.user.findMany({ orderBy: { createdAt: "asc" } })]);
  const secretsSet = Object.fromEntries(SECRET_KEYS.map((k) => [k, Boolean(s[k])]));
  const values = Object.fromEntries(Object.entries(s).filter(([k]) => !SECRET_KEYS.includes(k as never)).map(([k, v]) => [k, String(v)]));
  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const webhookUrl = `${appUrl}/api/whatsapp/webhook?token=${process.env.WEBHOOK_SECRET ? "WEBHOOK_SECRET" : "(غير مُعد)"}`;
  const apiReady = createProvider(s).isConfigured();
  const providerLabel = PROVIDER_OPTIONS.find((o) => o.value === s.whatsappProvider)?.label.split(" (")[0] ?? "—";
  const modeLabel = { manual: "يدوي", auto: "آلي", off: "متوقف" }[s.reminderMode] ?? s.reminderMode;
  const perHour = Math.round(3600 / Math.max(1, (s.sendMinDelaySeconds + s.sendMaxDelaySeconds) / 2));

  return (
    <div className="space-y-5">
      {/* ================= الرأس ================= */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white shadow-sm">
            <Icon className="h-6 w-6">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </Icon>
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">الإعدادات</h1>
            <p className="mt-0.5 text-sm text-gray-500">بيانات الصيدلية، الواتساب، التذكيرات والمستخدمون</p>
          </div>
        </div>
      </div>

      {/* ================= نظرة سريعة ================= */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Glance href="#card" icon={IC.pharmacy} label="الصيدلية" value={s.pharmacyName} ok={!!s.pharmacyPhone && !!s.pharmacyAddress} okText="البيانات مكتملة" badText="أكمل الهاتف والعنوان" />
        <Glance href="#whatsapp" icon={IC.whatsapp} label="الإرسال الآلي" value={providerLabel} ok={apiReady} okText="المزود جاهز" badText={s.whatsappProvider === "none" ? "إرسال يدوي فقط" : "أكمل بيانات المزود"} />
        <Glance href="#reminders" icon={IC.bell} label="تذكير الاستلام" value={modeLabel} ok={s.reminderMode !== "off"} okText={`قبل الموعد حسب كل مريض`} badText="التذكيرات متوقفة" />
        <Glance href="#users" icon={IC.users} label="المستخدمون" value={`${users.filter((u) => u.active).length} نشط`} ok okText={`${users.filter((u) => u.role === "ADMIN").length} مدير · ${users.filter((u) => u.role !== "ADMIN").length} موظف`} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* ================= فهرس الأقسام ================= */}
        <nav className="hidden lg:sticky lg:top-24 lg:block" aria-label="أقسام الإعدادات">
          <ul className="card space-y-0.5 p-2 sm:p-2">
            {SECTIONS.map((sec) => (
              <li key={sec.id}>
                <a href={`#${sec.id}`} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-bold text-gray-600 transition hover:bg-gray-50 hover:text-brand-700">
                  <Icon className="h-4 w-4 text-gray-400">{sec.icon}</Icon>
                  {sec.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-5">
          {/* فهرس الموبايل */}
          <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:hidden" aria-label="أقسام الإعدادات">
            {SECTIONS.map((sec) => (
              <a key={sec.id} href={`#${sec.id}`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-bold text-gray-600 ring-1 ring-inset ring-gray-200">
                <Icon className="h-3.5 w-3.5 text-gray-400">{sec.icon}</Icon>
                {sec.label}
              </a>
            ))}
          </nav>

          <ActionForm action={saveSettingsAction} className="space-y-5">
            {/* ---------- الصيدلية والبطاقة ---------- */}
            <Panel id="card" icon={IC.pharmacy} title="الصيدلية وبطاقة الهوية" hint="تظهر على وجهَي بطاقة المريض وفي الرسائل">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="اسم الصيدلية" htmlFor="pharmacyName">
                  <input id="pharmacyName" name="pharmacyName" className="input" defaultValue={s.pharmacyName} />
                </Field>
                <Field label="هاتف الصيدلية" htmlFor="pharmacyPhone">
                  <input id="pharmacyPhone" name="pharmacyPhone" className="input" dir="ltr" placeholder="07xxxxxxxxx" defaultValue={s.pharmacyPhone} />
                </Field>
                <Field label="العنوان" htmlFor="pharmacyAddress">
                  <input id="pharmacyAddress" name="pharmacyAddress" className="input" placeholder="بغداد، الكرادة، قرب ..." defaultValue={s.pharmacyAddress} />
                </Field>
                <Field label="أوقات الدوام" htmlFor="pharmacyHours">
                  <input id="pharmacyHours" name="pharmacyHours" className="input" placeholder="يومياً 9 صباحاً – 11 مساءً" defaultValue={s.pharmacyHours} />
                </Field>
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
                icon={<Icon className="h-4 w-4"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></Icon>}
              />

              <Field label="إرشادات الوجه الخلفي" htmlFor="cardBackNote" hint="كل سطر يظهر كنقطة مستقلة (4 أسطر كحد أقصى).">
                <textarea id="cardBackNote" name="cardBackNote" className="input min-h-24 text-sm leading-6" defaultValue={s.cardBackNote} />
              </Field>
            </Panel>

            {/* ---------- مزود الواتساب ---------- */}
            <Panel
              id="whatsapp"
              icon={IC.whatsapp}
              tone="wa"
              title="مزود الواتساب"
              hint="لإرسال التذكيرات والحملات تلقائياً"
              status={apiReady ? { ok: true, text: "متصل ومُعد" } : { ok: false, text: s.whatsappProvider === "none" ? "يدوي فقط" : "غير مكتمل" }}
            >
              <ProviderFields options={PROVIDER_OPTIONS} values={values} secretsSet={secretsSet} />
            </Panel>

            {/* ---------- حماية الرقم ---------- */}
            <Panel id="safety" icon={IC.shield} tone="amber" title="حماية الرقم من الحظر" hint="إرسال متدرج يشبه الإنسان">
              <div className="grid gap-4 sm:grid-cols-3">
                <Unit label="أقل فاصل بين الرسائل" name="sendMinDelaySeconds" value={s.sendMinDelaySeconds} unit="ثانية" />
                <Unit label="أكبر فاصل" name="sendMaxDelaySeconds" value={s.sendMaxDelaySeconds} unit="ثانية" />
                <Unit label="الحد اليومي" name="dailyLimit" value={s.dailyLimit} unit="رسالة" />
                <Unit label="بداية ساعات الإرسال" name="sendWindowStart" value={s.sendWindowStart} unit="ساعة" min={0} max={23} />
                <Unit label="نهاية ساعات الإرسال" name="sendWindowEnd" value={s.sendWindowEnd} unit="ساعة" min={1} max={24} />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Fact icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} text={`≈ ${perHour} رسالة في الساعة`} />
                <Fact icon={<><path d="M12 3v2M12 19v2M5 12H3M21 12h-2" /><circle cx="12" cy="12" r="4" /></>} text={`الإرسال من ${s.sendWindowStart}:00 إلى ${s.sendWindowEnd}:00`} />
                <Fact icon={<path d="M3 12h18M12 3v18" />} text="ما يتجاوز الساعات ينتظر لصباح اليوم التالي" />
              </div>
            </Panel>

            {/* ---------- التذكير ---------- */}
            <Panel id="reminders" icon={IC.bell} tone="sky" title="تذكير استلام الأدوية الشهرية" hint="رسالة قبل موعد الاستلام بالأيام المحددة لكل مريض">
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { v: "manual", l: "يدوي", d: "تظهر في «رسائل اليوم» وترسلها بضغطة", icon: <path d="M18 11V6a2 2 0 00-4 0v5M14 10V4a2 2 0 00-4 0v6M10 10.5V6a2 2 0 00-4 0v8a8 8 0 0016 0v-3a2 2 0 00-4 0" /> },
                  { v: "auto", l: "آلي", d: "النظام يرسلها تلقائياً عبر المزود", icon: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /> },
                  { v: "off", l: "متوقف", d: "بدون تذكيرات", icon: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></> },
                ].map((m) => (
                  <label
                    key={m.v}
                    className="group relative flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 transition hover:border-gray-300 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/50 has-[:checked]:ring-2 has-[:checked]:ring-brand-100"
                  >
                    <input type="radio" name="reminderMode" value={m.v} defaultChecked={s.reminderMode === m.v} className="peer sr-only" />
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 transition group-has-[:checked]:bg-brand-600 group-has-[:checked]:text-white">
                      <Icon className="h-[18px] w-[18px]">{m.icon}</Icon>
                    </span>
                    <span>
                      <span className="block text-sm font-extrabold text-gray-900">{m.l}</span>
                      <span className="block text-[11px] leading-4 text-gray-500">{m.d}</span>
                    </span>
                  </label>
                ))}
              </div>
              <Field label="نص رسالة التذكير" htmlFor="reminder-tpl">
                <textarea id="reminder-tpl" name="reminderTemplate" className="input min-h-28 text-sm leading-6" defaultValue={s.reminderTemplate} />
                <div className="mt-2"><VariableChips target="reminder-tpl" /></div>
              </Field>
            </Panel>

            {/* شريط الحفظ */}
            <div className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur">
              <p className="hidden items-center gap-2 text-xs text-gray-500 sm:flex">
                <Icon className="h-4 w-4 text-gray-400"><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></Icon>
                الحفظ يشمل: الصيدلية، الواتساب، حماية الرقم، والتذكير
              </p>
              <SubmitButton className="btn-primary h-11 w-full px-6 sm:w-auto">
                <Icon className="h-4 w-4"><path d="M20 6L9 17l-5-5" /></Icon>
                حفظ الإعدادات
              </SubmitButton>
            </div>
          </ActionForm>

          {/* ---------- الأمراض ---------- */}
          <div id="diseases" className="scroll-mt-24">
            <DiseaseManager />
          </div>

          {/* ---------- تجربة الاتصال ---------- */}
          <Panel id="test" icon={IC.plug} tone="wa" title="تجربة الاتصال" hint="تأكد أن المزود يعمل قبل الاعتماد عليه">
            <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
              <div className="flex flex-col justify-between gap-3 rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100">
                <div>
                  <p className="text-sm font-extrabold text-gray-900">حالة المزود</p>
                  <p className="text-[11px] text-gray-500">هل الرقم متصل وجاهز للإرسال؟</p>
                </div>
                <ActionForm action={testProviderAction}>
                  <SubmitButton className="btn-secondary h-10 w-full" pendingText="جارٍ الفحص...">
                    <Icon className="h-4 w-4"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></Icon>
                    فحص الحالة
                  </SubmitButton>
                </ActionForm>
              </div>
              <div className="rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100">
                <p className="text-sm font-extrabold text-gray-900">رسالة تجربة</p>
                <p className="mb-2.5 text-[11px] text-gray-500">أرسلها لرقمك للتأكد من وصول الرسائل</p>
                <ActionForm action={sendTestAction} className="grid gap-2 sm:grid-cols-[160px_1fr_auto]">
                  <input name="phone" className="input bg-white" dir="ltr" placeholder="07xxxxxxxxx" required />
                  <input name="body" className="input bg-white" placeholder="نص الرسالة (اختياري)" />
                  <SubmitButton className="btn h-11 bg-[#25d366] text-white hover:bg-[#1ebe5b]" pendingText="جارٍ الإرسال...">
                    <Icon className="h-4 w-4 -scale-x-100"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></Icon>
                    إرسال
                  </SubmitButton>
                </ActionForm>
              </div>
            </div>
            <details className="group rounded-lg border border-gray-200">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-gray-600 [&::-webkit-details-marker]:hidden">
                <Icon className="h-4 w-4 text-gray-400"><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7" /></Icon>
                عنوان الـ Webhook (تتبع الوصول والقراءة واستقبال «إيقاف»)
                <Icon className="ms-auto h-3.5 w-3.5 transition group-open:rotate-180"><path d="M6 9l6 6 6-6" /></Icon>
              </summary>
              <div className="space-y-1.5 border-t border-gray-100 px-3.5 py-3 text-xs text-gray-600">
                <code className="block break-all rounded-md bg-gray-900 px-3 py-2 text-[11px] text-emerald-300" dir="ltr">{webhookUrl}</code>
                <p>استبدل WEBHOOK_SECRET بالقيمة الموجودة في ملف .env. يحتاج أن يكون الموقع منشوراً على الإنترنت.</p>
              </div>
            </details>
          </Panel>

          {/* ---------- المستخدمون ---------- */}
          <Panel id="users" icon={IC.users} title="المستخدمون" hint="من يستطيع الدخول للنظام" count={users.length}>
            <ul className="space-y-2.5">
              {users.map((u) => (
                <li
                  key={u.id}
                  className={`group relative flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-xl border p-3.5 transition sm:flex-nowrap ${
                    u.active ? "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm" : "border-dashed border-gray-200 bg-gray-50/70"
                  }`}
                >
                  {/* شريط لوني جانبي حسب الصلاحية */}
                  <span className={`absolute inset-y-0 start-0 w-1 ${!u.active ? "bg-gray-300" : u.role === "ADMIN" ? "bg-brand-500" : "bg-sky-400"}`} aria-hidden />

                  {/* الصورة الرمزية */}
                  <span className="relative shrink-0">
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold ${
                        !u.active ? "bg-gray-200 text-gray-400" : u.role === "ADMIN" ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-600/30" : "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                      }`}
                    >
                      {u.name.trim().slice(0, 1)}
                    </span>
                    <span className={`absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white ${u.active ? "bg-emerald-500" : "bg-gray-300"}`} title={u.active ? "فعّال" : "موقوف"} />
                  </span>

                  {/* الاسم والتفاصيل */}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className={`truncate text-[15px] font-extrabold ${u.active ? "text-gray-900" : "text-gray-500"}`}>{u.name}</span>
                      {u.id === me.id && <span className="rounded-md bg-gray-900 px-1.5 py-px text-[10px] font-bold text-white">أنت</span>}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-px text-[10px] font-bold ring-1 ring-inset ${
                          u.role === "ADMIN" ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-sky-50 text-sky-700 ring-sky-200"
                        }`}
                      >
                        <Icon className="h-3 w-3">{u.role === "ADMIN" ? <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /> : <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>}</Icon>
                        {u.role === "ADMIN" ? "مدير" : "موظف"}
                      </span>
                      {!u.active && <span className="rounded-md bg-red-50 px-1.5 py-px text-[10px] font-bold text-red-700 ring-1 ring-inset ring-red-200">موقوف</span>}
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                      <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-gray-600">
                        <span dir="ltr">@{u.username}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Icon className="h-3 w-3 text-gray-400"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>
                        أُضيف {formatDate(u.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Icon className="h-3 w-3 text-gray-400"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></Icon>
                        {u.passwordChangedAt ? `آخر تغيير لكلمة المرور ${formatDate(u.passwordChangedAt)}` : "لم تُغيَّر كلمة المرور بعد"}
                      </span>
                    </p>
                  </div>

                  {/* الإجراءات */}
                  <div className="flex w-full shrink-0 items-center gap-2 border-t border-gray-100 pt-3 sm:w-auto sm:border-0 sm:pt-0">
                    <UserEditDialog target={{ id: u.id, name: u.name, username: u.username, role: u.role }} self={u.id === me.id} />
                    <PasswordDialog target={{ id: u.id, name: u.name, username: u.username, role: u.role }} self={u.id === me.id} />
                    {u.id !== me.id && (
                      <form action={toggleUserAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <SubmitButton
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ring-1 ring-inset transition ${u.active ? "bg-white text-red-600 ring-red-200 hover:bg-red-50" : "bg-brand-600 text-white ring-brand-600 hover:bg-brand-700"}`}
                          pendingText="..."
                          tone={u.active ? "danger" : undefined}
                          confirmTitle={u.active ? `إيقاف حساب ${u.name}؟` : undefined}
                          confirm={u.active ? "لن يستطيع الدخول للنظام حتى تعيد تفعيله." : undefined}
                          confirmLabel={u.active ? "إيقاف" : undefined}
                        >
                          <Icon className="h-3.5 w-3.5">{u.active ? <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></> : <path d="M20 6L9 17l-5-5" />}</Icon>
                          {u.active ? "إيقاف" : "تفعيل"}
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-lg border-2 border-dashed border-gray-200 p-3.5">
              <p className="mb-2.5 flex items-center gap-1.5 text-sm font-extrabold text-gray-800">
                <Icon className="h-4 w-4 text-brand-600"><path d="M12 5v14M5 12h14" /></Icon>
                إضافة مستخدم
              </p>
              <ActionForm action={createUserAction} resetOnSuccess className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_120px_auto]">
                <input name="name" className="input" placeholder="الاسم" required />
                <input name="username" className="input" dir="ltr" placeholder="username" required />
                <input name="password" type="password" className="input" placeholder="كلمة المرور" autoComplete="new-password" required />
                <Select
                  name="role"
                  defaultValue="STAFF"
                  ariaLabel="الصلاحية"
                  title="صلاحية المستخدم"
                  options={[
                    { value: "STAFF", label: "موظف", hint: "الصرف والمرضى والرسائل" },
                    { value: "ADMIN", label: "مدير", hint: "كل الصلاحيات والإعدادات" },
                  ]}
                />
                <SubmitButton className="btn-primary h-11">إضافة</SubmitButton>
              </ActionForm>
            </div>
          </Panel>
        </div>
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

const TONES = {
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  wa: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
};

function Panel({
  id,
  icon,
  title,
  hint,
  tone = "brand",
  status,
  count,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  hint?: string;
  tone?: keyof typeof TONES;
  status?: { ok: boolean; text: string };
  count?: number;
  children: ReactNode;
}) {
  return (
    <section id={id} className="card scroll-mt-24 p-0 sm:p-0">
      <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3.5 sm:px-5">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${TONES[tone]}`}>
          <Icon className="h-5 w-5">{icon}</Icon>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-extrabold text-gray-900">
            {title}
            {count !== undefined && <span className="rounded-md bg-gray-100 px-1.5 text-xs font-bold text-gray-500">{count}</span>}
          </h2>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
        {status && (
          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold ring-1 ring-inset ${status.ok ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status.ok ? "bg-emerald-500" : "bg-amber-500"}`} />
            {status.text}
          </span>
        )}
      </header>
      <div className="space-y-5 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

function Unit({ label, name, value, unit, min, max }: { label: string; name: string; value: number; unit: string; min?: number; max?: number }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <div className="flex h-11 items-stretch overflow-hidden rounded-lg border border-gray-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
        <input id={name} name={name} type="number" min={min} max={max} dir="ltr" defaultValue={value} className="min-w-0 flex-1 bg-transparent px-3 text-sm font-bold outline-none" />
        <span className="flex items-center border-s border-gray-200 bg-gray-50 px-3 text-xs font-bold text-gray-500">{unit}</span>
      </div>
    </div>
  );
}

function Fact({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-md bg-amber-50/60 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-100">
      <Icon className="h-3.5 w-3.5 shrink-0 text-amber-600">{icon}</Icon>
      {text}
    </p>
  );
}

function Glance({ href, icon, label, value, ok, okText, badText }: { href: string; icon: ReactNode; label: string; value: string; ok: boolean; okText: string; badText?: string }) {
  return (
    <a href={href} className="card flex flex-col gap-2 p-3.5 transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md sm:p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
          <Icon className="h-4 w-4">{icon}</Icon>
        </span>
        <span className="text-xs font-bold text-gray-500">{label}</span>
      </div>
      <p className="truncate text-base font-extrabold text-gray-900">{value}</p>
      <p className={`flex items-center gap-1.5 text-[11px] font-bold ${ok ? "text-emerald-700" : "text-amber-700"}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? "bg-emerald-500" : "bg-amber-500"}`} />
        <span className="truncate">{ok ? okText : badText}</span>
      </p>
    </a>
  );
}
