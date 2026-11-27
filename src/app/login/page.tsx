import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="mx-auto h-16 w-16" />
          <h1 className="mt-3 text-2xl font-extrabold text-brand-800">رعاية</h1>
          <p className="text-sm text-gray-500">نظام متابعة المرضى المزمنين</p>
        </div>
        <ActionForm action={loginAction} className="card space-y-4">
          <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
          <div>
            <label className="label" htmlFor="username">اسم المستخدم</label>
            <input id="username" name="username" className="input" autoComplete="username" dir="ltr" required />
          </div>
          <div>
            <label className="label" htmlFor="password">كلمة المرور</label>
            <input id="password" name="password" type="password" className="input" autoComplete="current-password" dir="ltr" required />
          </div>
          <SubmitButton className="btn-primary w-full" pendingText="جارٍ الدخول...">دخول</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
