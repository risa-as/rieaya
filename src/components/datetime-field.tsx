"use client";

import { useRef } from "react";

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * حقل تاريخ ووقت بتوقيت جهاز المستخدم، يُرسل للسيرفر كـ ISO (UTC) في حقل مخفي.
 * القيمة الافتراضية تُحسب في المتصفح (بعد التحميل) حتى تستخدم توقيت الجهاز.
 */
export function DateTimeField({ name, defaultValue, required }: { name: string; defaultValue?: string; required?: boolean }) {
  const hidden = useRef<HTMLInputElement>(null);

  const sync = (el: HTMLInputElement) => {
    if (hidden.current) hidden.current.value = el.value ? new Date(el.value).toISOString() : "";
  };

  return (
    <>
      <input
        type="datetime-local"
        className="input"
        required={required}
        ref={(el) => {
          if (el && !el.value) {
            el.defaultValue = toLocalInput(defaultValue ? new Date(defaultValue) : new Date(Date.now() + 10 * 60000));
            sync(el);
            // حتى يعود الحقل لقيمته الافتراضية عند form.reset()
            if (hidden.current) hidden.current.defaultValue = hidden.current.value;
          }
        }}
        onChange={(e) => sync(e.currentTarget)}
      />
      <input ref={hidden} type="hidden" name={name} />
    </>
  );
}
