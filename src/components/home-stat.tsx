import Link from "next/link";
import type { ReactNode } from "react";

export const TONES = {
  brand: { icon: "bg-brand-50 text-brand-700 ring-brand-100", value: "text-gray-900", bar: "bg-brand-500" },
  red: { icon: "bg-red-50 text-red-600 ring-red-100", value: "text-red-600", bar: "bg-red-500" },
  amber: { icon: "bg-amber-50 text-amber-600 ring-amber-100", value: "text-amber-600", bar: "bg-amber-500" },
  sky: { icon: "bg-sky-50 text-sky-600 ring-sky-100", value: "text-sky-700", bar: "bg-sky-500" },
  green: { icon: "bg-emerald-50 text-emerald-600 ring-emerald-100", value: "text-gray-900", bar: "bg-emerald-500" },
} as const;

/** بطاقة إحصائية للصفحة الرئيسية: أيقونة + رقم + سطر توضيحي + رابط */
export function HomeStat({
  href,
  label,
  value,
  unit,
  tone,
  icon,
  meta,
  cta,
}: {
  href: string;
  label: string;
  value: number;
  unit?: string;
  tone: keyof typeof TONES;
  icon: ReactNode;
  meta: ReactNode;
  cta: string;
}) {
  const t = TONES[tone];
  return (
    <Link
      href={href}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md sm:p-5"
    >
      <span className={`absolute inset-x-0 top-0 h-1 ${t.bar} opacity-0 transition group-hover:opacity-100`} />

      <div className="flex items-center gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 sm:h-10 sm:w-10 ring-inset ${t.icon}`}>{icon}</span>
        <span className="text-[13px] font-bold leading-tight text-gray-600 sm:text-sm">{label}</span>
      </div>

      <p className="mt-4 flex items-baseline gap-1.5">
        <span className={`text-3xl font-extrabold tabular-nums leading-none sm:text-4xl ${value ? t.value : "text-gray-300"}`}>{value}</span>
        {unit && <span className="text-sm font-semibold text-gray-400">{unit}</span>}
      </p>

      <div className="mt-2 min-h-5 text-[11px] font-semibold text-gray-500 sm:text-xs">{meta}</div>

      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs font-bold text-gray-500 transition group-hover:text-brand-700">
        <span>{cta}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 transition group-hover:-translate-x-1" aria-hidden>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      </div>
    </Link>
  );
}

/** سطر توضيحي ملوّن بنقطة */
export function Meta({ tone = "gray", children }: { tone?: "gray" | "red" | "green" | "amber"; children: ReactNode }) {
  const dot = { gray: "bg-gray-300", red: "bg-red-500", green: "bg-emerald-500", amber: "bg-amber-500" }[tone];
  const text = { gray: "text-gray-500", red: "text-red-600", green: "text-emerald-600", amber: "text-amber-700" }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 ${text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

const p = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", className: "h-5 w-5", "aria-hidden": true } as const;

export const Icons = {
  users: (
    <svg {...p}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 010 6.8M18.5 14.4c1.8.8 3 2.9 3 5.6" />
    </svg>
  ),
  pill: (
    <svg {...p}>
      <path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" />
    </svg>
  ),
  bell: (
    <svg {...p}>
      <path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 003.4 0" />
    </svg>
  ),
  chat: (
    <svg {...p}>
      <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />
      <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
    </svg>
  ),
};
