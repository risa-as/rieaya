import Link from "next/link";
import type { ReactNode } from "react";
import { explainError, type ErrorKind } from "@/lib/message-errors";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const ICONS: Record<ErrorKind, ReactNode> = {
  quota: <><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M12 8v4M12 16h.01" /></>,
  auth: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></>,
  notLinked: <><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7" /><path d="M3 3l18 18" /></>,
  noWhatsapp: <><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  optOut: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>,
  dailyLimit: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  rateLimit: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  network: <><path d="M5 12.6a10 10 0 0114 0M8.5 16a5 5 0 017 0M12 19.5h.01" /><path d="M3 3l18 18" /></>,
  cancelled: <><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></>,
  generic: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></>,
};

/** تنبيهات «مؤقتة» بلون كهرماني، والدائمة بالأحمر */
const TONE = (kind: ErrorKind, retryable: boolean) =>
  kind === "cancelled" || kind === "optOut"
    ? { box: "bg-gray-50 ring-gray-200", icon: "bg-gray-200 text-gray-600", title: "text-gray-800" }
    : retryable
      ? { box: "bg-amber-50/70 ring-amber-200", icon: "bg-amber-100 text-amber-700", title: "text-amber-900" }
      : { box: "bg-red-50/70 ring-red-200", icon: "bg-red-100 text-red-600", title: "text-red-800" };

/** صندوق خطأ إرسال رسالة: عنوان واضح + شرح + ما العمل + التفاصيل التقنية مطوية */
export function MessageError({ raw, compact = false }: { raw: string; compact?: boolean }) {
  const e = explainError(raw);
  const t = TONE(e.kind, e.retryable);

  if (compact) {
    return (
      <div className={`mt-1.5 flex items-start gap-2 rounded-md px-2.5 py-2 ring-1 ring-inset ${t.box}`}>
        <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded ${t.icon}`}>
          <svg {...i} className="h-3 w-3">{ICONS[e.kind]}</svg>
        </span>
        <div className="min-w-0 text-xs leading-5">
          <p className={`font-extrabold ${t.title}`}>{e.title}</p>
          <p className="text-gray-600">{e.detail}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`mt-2 overflow-hidden rounded-lg ring-1 ring-inset ${t.box}`}>
      <div className="flex items-start gap-3 p-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.icon}`}>
          <svg {...i} className="h-4 w-4">{ICONS[e.kind]}</svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-extrabold ${t.title}`}>{e.title}</p>
          <p className="mt-0.5 text-xs leading-5 text-gray-700">{e.detail}</p>
          {e.fix && (
            <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-gray-600">
              <svg {...i} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400"><path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" /></svg>
              {e.fix}
            </p>
          )}
          {e.action && (
            e.action.external ? (
              <a href={e.action.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-2.5 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-gray-50">
                {e.action.label}
                <svg {...i} className="h-3.5 w-3.5"><path d="M15 3h6v6M10 14L21 3M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /></svg>
              </a>
            ) : (
              <Link href={e.action.href} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-2.5 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-gray-50">
                {e.action.label}
                <svg {...i} className="h-3.5 w-3.5"><path d="M15 18l-6-6 6-6" /></svg>
              </Link>
            )
          )}
        </div>
      </div>
      {e.technical && e.technical !== e.detail && (
        <details className="group border-t border-black/5 bg-white/50">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-gray-500 hover:text-gray-700 [&::-webkit-details-marker]:hidden">
            <svg {...i} className="h-3 w-3 transition group-open:rotate-90"><path d="M15 18l-6-6 6-6" /></svg>
            التفاصيل التقنية
          </summary>
          <pre dir="ltr" className="max-h-32 overflow-auto whitespace-pre-wrap break-all px-3 pb-2.5 text-left font-mono text-[10px] leading-4 text-gray-500">{e.technical}</pre>
        </details>
      )}
    </div>
  );
}
