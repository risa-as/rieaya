import type { ReactNode } from "react";
import { QrScanner } from "./qr-scanner";

const icon = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** قسم البحث الرئيسي في الصفحة الرئيسية */
export function HeroSearch({ name, greeting, today }: { name: string; greeting: string; today: string }) {
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-brand-800 px-5 py-8 text-white shadow-lg sm:px-10 sm:py-11">
      {/* الخلفية: تدرّج + شبكة نقاط + توهج */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-bl from-brand-600 via-brand-700 to-brand-900" />
      <div
        className="absolute inset-0 -z-10 opacity-[0.12]"
        style={{ backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1.2px)", backgroundSize: "18px 18px" }}
      />
      <div className="absolute -top-24 right-1/4 -z-10 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl" />

      {/* رسمة الهوية الزخرفية */}
      <CardArt className="pointer-events-none absolute -left-10 top-1/2 -z-10 hidden w-[340px] -translate-y-1/2 -rotate-[8deg] opacity-[0.16] lg:block" />

      <div className="max-w-2xl">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-md bg-white/10 px-2.5 py-1 ring-1 ring-inset ring-white/15">{today}</span>
          <span className="text-brand-100">
            {greeting}، {name}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold leading-snug sm:text-[2rem]">ابحث عن مريض</h1>
        <p className="mt-1.5 text-sm text-brand-100 sm:text-base">برقم الهوية أو الاسم أو رقم الهاتف، أو امسح الـ QR من بطاقة المريض.</p>

        <form action="/search" className="mt-6">
          <div className="flex items-center gap-1.5 rounded-xl bg-white p-1.5 text-gray-900 shadow-2xl shadow-brand-950/30 ring-1 ring-black/5 transition focus-within:ring-4 focus-within:ring-white/30">
            <span className="flex h-11 shrink-0 items-center ps-3 text-brand-600 sm:h-12">
              <svg {...icon} className="h-5 w-5">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            </span>
            <input
              name="q"
              autoFocus
              required
              autoComplete="off"
              aria-label="رقم الهوية أو الاسم"
              placeholder="رقم الهوية أو اسم المريض"
              className="h-11 min-w-0 flex-1 bg-transparent px-1 text-base font-bold outline-none placeholder:font-semibold placeholder:text-gray-400 sm:h-12 sm:text-lg"
            />
            <QrScanner className="flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold text-gray-600 transition hover:bg-gray-100 hover:text-brand-700 sm:h-12">
              <svg {...icon} className="h-5 w-5">
                <path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3" />
                <path d="M4 12h16" />
              </svg>
              <span className="hidden sm:inline">مسح QR</span>
            </QrScanner>
            <button className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-bold text-white transition hover:bg-brand-700 sm:h-12 sm:px-7">
              بحث
              <svg {...icon} className="h-4 w-4">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-brand-100">
          <Tip>يكفي كتابة الرقم فقط: <b className="font-mono text-white" dir="ltr">125</b></Tip>
          <Tip>رقم مطابق يفتح ملف المريض مباشرة</Tip>
        </div>
      </div>
    </section>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg {...icon} className="h-3.5 w-3.5 text-brand-200">
        <path d="M20 6L9 17l-5-5" />
      </svg>
      {children}
    </span>
  );
}

/** بطاقة هوية مرسومة بخطوط بسيطة */
function CardArt({ className }: { className?: string }) {
  const qr = [
    [1, 1, 1, 0, 1], [1, 0, 1, 1, 0], [1, 1, 1, 0, 1], [0, 1, 0, 1, 1], [1, 0, 1, 1, 1],
  ];
  return (
    <svg viewBox="0 0 340 214" fill="none" className={className} aria-hidden>
      <rect x="2" y="2" width="336" height="210" rx="18" stroke="#fff" strokeWidth="3" />
      <rect x="2" y="2" width="336" height="44" rx="18" fill="#fff" fillOpacity=".35" />
      <rect x="24" y="70" width="64" height="74" rx="10" stroke="#fff" strokeWidth="3" />
      <circle cx="56" cy="98" r="13" stroke="#fff" strokeWidth="3" />
      <path d="M34 138c3-14 12-20 22-20s19 6 22 20" stroke="#fff" strokeWidth="3" />
      <rect x="104" y="76" width="120" height="10" rx="5" fill="#fff" />
      <rect x="104" y="98" width="84" height="8" rx="4" fill="#fff" fillOpacity=".6" />
      <rect x="104" y="160" width="140" height="16" rx="5" fill="#fff" />
      {qr.flatMap((row, y) =>
        row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={250 + x * 14} y={70 + y * 14} width="11" height="11" rx="2" fill="#fff" /> : null)),
      )}
    </svg>
  );
}
