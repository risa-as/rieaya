"use client";

import { useEffect, useState } from "react";

/** خيارات الطباعة: طباعة الوجه الخلفي أو الأمامي فقط */
export function PrintOptions() {
  const [back, setBack] = useState(true);
  useEffect(() => {
    document.body.dataset.printBack = back ? "1" : "0";
    return () => {
      delete document.body.dataset.printBack;
    };
  }, [back]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm font-bold text-gray-700 transition hover:bg-gray-50 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-800">
        <input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} className="h-4 w-4 accent-brand-600" />
        طباعة الوجه الخلفي
      </label>
      <button type="button" onClick={() => window.print()} className="btn-primary h-10">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
          <path d="M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2" />
          <rect x="6" y="14" width="12" height="7" rx="1" />
        </svg>
        طباعة الهوية
      </button>
    </div>
  );
}
