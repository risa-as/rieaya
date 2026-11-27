import Link from "next/link";
import type { Missing } from "@/lib/patient-status";

/** شريط يوضح ما ينقص ملف المريض، مع زر لإكمال كل نقص */
export function MissingBar({ items }: { items: Missing[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
        </svg>
        ينقص الملف:
      </span>
      {items.map((m) => (
        <Link
          key={m.label}
          href={m.href}
          className="group inline-flex h-7 items-center gap-1.5 rounded-md bg-white ps-2.5 pe-1 text-xs font-bold text-gray-700 ring-1 ring-inset ring-amber-200 transition hover:ring-amber-400"
        >
          {m.label}
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800 transition group-hover:bg-amber-500 group-hover:text-white">
            {m.fix} ←
          </span>
        </Link>
      ))}
    </div>
  );
}
