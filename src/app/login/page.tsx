import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PasswordInput } from "@/components/password-input";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "تسجيل الدخول" };

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const { next } = await searchParams;
  const settings = await getSettings();

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* ================= النموذج ================= */}
      <section className="relative flex flex-col px-5 py-8 sm:px-10">
        <header className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/abjad.png" alt="أبجد" width={44} height={44} className="h-11 w-11 rounded-lg bg-white object-contain ring-1 ring-gray-200" />
          <div>
            <p className="text-lg font-extrabold leading-none text-gray-900">رعاية</p>
            <p className="mt-0.5 text-[11px] text-gray-500">متابعة المرضى المزمنين</p>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold leading-tight text-gray-900">أهلاً بعودتك 👋</h1>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            سجّل الدخول إلى نظام <b className="font-bold text-gray-800">{settings.pharmacyName}</b> لمتابعة مرضاك وأدويتهم.
          </p>

          <ActionForm action={loginAction} className="mt-8 space-y-5">
            <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
            <div>
              <label className="mb-1.5 block text-sm font-bold text-gray-700" htmlFor="username">اسم المستخدم</label>
              <div className="flex h-12 items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-3.5 transition focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100">
                <svg {...i} className="h-[18px] w-[18px] shrink-0 text-gray-400"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                <input
                  id="username"
                  name="username"
                  autoComplete="username"
                  dir="ltr"
                  required
                  autoFocus
                  placeholder="username"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-300"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-gray-700" htmlFor="password">كلمة المرور</label>
              <PasswordInput id="password" name="password" autoComplete="current-password" />
            </div>
            <SubmitButton className="btn h-12 w-full bg-brand-600 text-base text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700" pendingText="جارٍ الدخول...">
              تسجيل الدخول
              <svg {...i} className="h-5 w-5"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
            </SubmitButton>
          </ActionForm>

          <p className="mt-6 flex items-start gap-2 rounded-lg bg-gray-50 p-3 text-xs leading-5 text-gray-500 ring-1 ring-inset ring-gray-100">
            <svg {...i} className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></svg>
            نسيت كلمة المرور؟ اطلب من مدير النظام تغييرها من صفحة الإعدادات.
          </p>
        </div>

        <footer className="flex items-center justify-between text-[11px] text-gray-400">
          <span className="inline-flex items-center gap-1">
            <svg {...i} className="h-3.5 w-3.5"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /></svg>
            دخول آمن للمستخدمين المصرّح لهم فقط
          </span>
          <span>© {new Date().getFullYear()} رعاية</span>
        </footer>
      </section>

      {/* ================= الواجهة البصرية ================= */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 lg:flex lg:flex-col lg:justify-center lg:p-12 xl:p-16">
        {/* زخرفة */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -end-24 -top-24 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -start-16 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative mx-auto w-full max-w-lg">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-brand-100 ring-1 ring-inset ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            نظام الصيدلية للأمراض المزمنة
          </p>
          <h2 className="mt-5 text-4xl font-extrabold leading-[1.3] text-white">
            كل مريض مزمن
            <br />
            <span className="text-emerald-300">يستلم دواءه في وقته.</span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-brand-100/80">
            بطاقة هوية لكل مريض، حساب دقيق لأيام كل دواء، وتذكير على الواتساب قبل أن ينفد.
          </p>

          {/* بطاقة توضيحية */}
          <div className="relative mt-10">
            <div className="absolute inset-x-8 -bottom-3 h-full rounded-xl bg-white/10 ring-1 ring-white/10" />
            <div className="relative overflow-hidden rounded-xl bg-white p-5 shadow-2xl shadow-black/30 ring-1 ring-black/5 [transform:rotate(-2deg)]">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/abjad.png" alt="" className="h-7 w-7 rounded-md object-contain ring-1 ring-gray-200" />
                  <span className="text-sm font-extrabold text-gray-900">{settings.pharmacyName}</span>
                </div>
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">بطاقة مريض مزمن</span>
              </div>
              <div className="mt-4 flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-brand-100 text-brand-700">
                  <svg {...i} className="h-8 w-8"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3 w-3/4 rounded-full bg-gray-200" />
                  <div className="h-2.5 w-1/2 rounded-full bg-gray-100" />
                  <div className="inline-flex h-7 items-stretch overflow-hidden rounded-md ring-1 ring-inset ring-gray-200">
                    <span className="flex items-center bg-brand-50 px-2 text-[10px] font-bold text-brand-700">رقم الهوية</span>
                    <span className="flex items-center px-2 text-xs font-extrabold tracking-wider text-brand-800" dir="ltr">CH · 00001</span>
                  </div>
                </div>
                <div className="grid h-16 w-16 shrink-0 grid-cols-5 gap-0.5 rounded-md bg-white p-1.5 ring-1 ring-gray-200">
                  {QR.map((on, n) => (
                    <span key={n} className={`rounded-[1px] ${on ? "bg-gray-900" : ""}`} />
                  ))}
                </div>
              </div>
            </div>

            {/* إشعار واتساب */}
            <div className="absolute -bottom-8 -start-6 flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 shadow-xl shadow-black/20 ring-1 ring-black/5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#25d366] text-white">
                <svg {...i} className="h-[18px] w-[18px]"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /></svg>
              </span>
              <div>
                <p className="text-xs font-extrabold text-gray-900">تذكير بموعد الاستلام</p>
                <p className="text-[11px] text-gray-500">أُرسل قبل الموعد بـ 3 أيام ✓✓</p>
              </div>
            </div>
          </div>

          <ul className="mt-16 grid grid-cols-3 gap-3">
            <Feature icon={<><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M7 15h4M14 10h3" /></>} title="هوية بـ QR" text="تعرّف على المريض بثانية" />
            <Feature icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} title="أيام الدواء" text="موعد كل دواء بدقة" />
            <Feature icon={<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />} title="تذكير واتساب" text="قبل أن ينفد الدواء" />
          </ul>
        </div>
      </aside>
    </main>
  );
}

// نمط QR توضيحي ثابت
const QR = [1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1];


function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="rounded-lg bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10 backdrop-blur">
      <svg {...i} className="h-5 w-5 text-emerald-300">{icon}</svg>
      <p className="mt-2 text-sm font-extrabold text-white">{title}</p>
      <p className="mt-0.5 text-[11px] leading-4 text-brand-100/70">{text}</p>
    </li>
  );
}
