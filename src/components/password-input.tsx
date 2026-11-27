"use client";

import { useState } from "react";

/** حقل كلمة مرور مع زر إظهار/إخفاء وتنبيه عند تفعيل Caps Lock */
export function PasswordInput({ id, name, autoComplete }: { id: string; name: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

  return (
    <div>
      <div className="flex h-12 items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-3.5 transition focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100">
        <svg {...i} className="h-[18px] w-[18px] shrink-0 text-gray-400"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          dir="ltr"
          required
          placeholder="••••••••"
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-300"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        >
          {show ? (
            <svg {...i} className="h-[18px] w-[18px]"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.7 9.7 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 005.4-1.6" /></svg>
          ) : (
            <svg {...i} className="h-[18px] w-[18px]"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          )}
        </button>
      </div>
      {caps && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
          <svg {...i} className="h-3.5 w-3.5"><path d="M12 4l8 8h-5v4H9v-4H4l8-8zM9 20h6" /></svg>
          زر الأحرف الكبيرة (Caps Lock) مفعّل
        </p>
      )}
    </div>
  );
}
