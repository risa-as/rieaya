import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          {/* الشعار */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/abjad.png" alt="أبجد" width={36} height={36} className="h-9 w-9 rounded-lg bg-white object-contain ring-1 ring-gray-200" />
            <span className="text-xl font-extrabold text-brand-800">رعاية</span>
          </Link>

          {/* القائمة — على الشاشات الكبيرة فقط */}
          <div className="hidden h-6 w-px bg-gray-200 lg:block" />
          <Nav isAdmin={isAdmin} className="hidden flex-1 lg:flex" />

          {/* المستخدم */}
          <div className="ms-auto flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" strokeLinecap="round" />
                </svg>
              </span>
              <span className="text-sm font-bold text-gray-700">{user.name}</span>
            </div>
            <form action={logoutAction} className="flex">
              <button className="flex h-9 items-center rounded-md border border-gray-200 px-3 text-sm font-bold text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                خروج
              </button>
            </form>
          </div>
        </div>

        {/* القائمة على الموبايل والتابلت: صف ثانٍ قابل للسحب */}
        <div className="border-t border-gray-100 lg:hidden">
          <Nav isAdmin={isAdmin} className="mx-auto max-w-6xl px-4 py-2" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 print:p-0">{children}</main>
    </div>
  );
}
