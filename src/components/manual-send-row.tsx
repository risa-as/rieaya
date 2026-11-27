"use client";

import { useState, useTransition } from "react";
import { recordManual, sendViaApi } from "@/app/actions/messages";

const WA_PATH =
  "M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.2-.7-2.7-1.1-4.4-3.8-4.6-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z";

/** أزرار إرسال تذكير لمريض: فتح واتساب يدوياً أو إرسال تلقائي عبر النظام */
export function ManualSendRow({ patientId, phone, body, apiReady }: { patientId: string; phone: string; body: string; apiReady: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <span className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-sm font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
        {done}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
      <div className="flex gap-2">
        <button
          type="button"
          className="btn h-10 flex-1 bg-[#25d366] px-4 text-white hover:bg-[#1ebe5b] disabled:opacity-60 sm:flex-none"
          disabled={pending}
          onClick={() => {
            setError(null);
            window.open(`https://wa.me/${phone}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
            start(async () => {
              const r = await recordManual({ patientId, body, source: "REMINDER" });
              if (r?.ok) setDone("سُجّلت كمرسلة");
              else setError(r?.error ?? "تعذّر التسجيل");
            });
          }}
        >
          {pending ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]" aria-hidden><path d={WA_PATH} /></svg>
          )}
          فتح واتساب
        </button>
        {apiReady && (
          <button
            type="button"
            className="btn h-10 bg-gray-900 px-3.5 text-white hover:bg-gray-800 disabled:opacity-60"
            disabled={pending}
            title="إرسال تلقائي عبر النظام"
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await sendViaApi({ patientId, body, source: "REMINDER" });
                if (r?.ok) setDone("أُرسلت");
                else setError(r?.error ?? "تعذّر الإرسال");
              })
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 -scale-x-100" aria-hidden>
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
            إرسال تلقائي
          </button>
        )}
      </div>
      {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
    </div>
  );
}
