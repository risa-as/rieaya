"use client";

import { TEMPLATE_VARIABLES } from "@/lib/template";

/** أزرار لإدراج المتغيرات داخل حقل نص الرسالة */
export function VariableChips({ target }: { target: string }) {
  return (
    <div className="flex flex-wrap gap-1">
      {TEMPLATE_VARIABLES.map((v) => (
        <button
          key={v.key}
          type="button"
          title={v.label}
          className="rounded-lg bg-brand-50 px-2 py-1 text-xs font-bold text-brand-800 hover:bg-brand-100"
          onClick={() => {
            const el = document.getElementById(target) as HTMLTextAreaElement | null;
            if (!el) return;
            const start = el.selectionStart ?? el.value.length;
            el.value = el.value.slice(0, start) + v.key + el.value.slice(el.selectionEnd ?? start);
            el.focus();
            el.selectionStart = el.selectionEnd = start + v.key.length;
          }}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
