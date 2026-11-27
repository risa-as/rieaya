"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/* ---------- صورة المريض: منطقة رفع مع معاينة ---------- */

export function PhotoField({
  name,
  current,
  title = "صورة المريض",
  emptyTitle = "أضف صورة المريض",
  description = "اسحب الصورة هنا أو اخترها — JPG أو PNG أو WEBP حتى 8MB. تظهر على الهوية.",
  fit = "cover",
  placeholder = "person",
}: {
  name: string;
  current?: string | null;
  title?: string;
  emptyTitle?: string;
  description?: string;
  fit?: "cover" | "contain";
  /** أيقونة المكان الفارغ */
  placeholder?: "person" | "pill" | "logo";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const shown = preview ?? current ?? null;

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const pick = (file?: File | null) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f && input.current) {
          const dt = new DataTransfer();
          dt.items.add(f);
          input.current.files = dt.files;
          input.current.dispatchEvent(new Event("change", { bubbles: true }));
          pick(f);
        }
      }}
      className={`flex items-center gap-4 rounded-lg border-2 border-dashed p-3 transition ${
        drag ? "border-brand-500 bg-brand-50" : "border-gray-200 bg-gray-50/50 hover:border-gray-300"
      }`}
    >
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-gray-400 ring-1 ring-gray-200 transition hover:text-brand-600 hover:ring-brand-300"
        aria-label="اختيار صورة"
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className={`h-full w-full ${fit === "contain" ? "object-contain p-1.5" : "object-cover"}`} />
        ) : (
          <svg {...i} className="h-8 w-8">
            {placeholder === "pill" ? (
              <path d="M10.5 20.5a5 5 0 01-7-7l6-6a5 5 0 017 7l-6 6zM8.5 8.5l7 7" />
            ) : placeholder === "logo" ? (
              <>
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="9" cy="9" r="2" />
                <path d="M21 15l-5-5L5 21" />
              </>
            ) : (
              <>
                <circle cx="12" cy="9" r="3.5" />
                <path d="M5 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5" />
              </>
            )}
          </svg>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-gray-900/60 py-0.5 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
          {shown ? "تغيير" : "اختيار"}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-gray-800">{shown ? title : emptyTitle}</p>
        <p className="mt-0.5 text-xs text-gray-500">{description}</p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => input.current?.click()} className="h-8 rounded-md border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition hover:bg-gray-50">
            {shown ? "تغيير الصورة" : "اختيار صورة"}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                if (input.current) {
                  input.current.value = "";
                  input.current.dispatchEvent(new Event("change", { bubbles: true }));
                }
              }}
              className="h-8 rounded-md px-3 text-xs font-bold text-red-600 transition hover:bg-red-50"
            >
              إلغاء الاختيار
            </button>
          )}
        </div>
      </div>

      <input ref={input} name={name} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/* ---------- اختيار من خيارات (أزرار متجاورة) ---------- */

export function Segmented({
  name,
  options,
  defaultValue = "",
  required,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <div className="grid h-11 auto-cols-fr grid-flow-col gap-1 rounded-lg bg-gray-100 p-1">
      {options.map((o) => (
        <label key={o.value} className="relative cursor-pointer">
          <input type="radio" name={name} value={o.value} defaultChecked={defaultValue === o.value} required={required} className="peer sr-only" />
          <span className="flex h-full items-center justify-center rounded-md text-sm font-bold text-gray-500 transition hover:text-gray-800 peer-checked:bg-white peer-checked:text-brand-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

/* ---------- مفتاح تشغيل بشكل بطاقة ---------- */

export function ToggleCard({ name, title, description, defaultChecked, icon }: { name: string; title: string; description: string; defaultChecked?: boolean; icon: ReactNode }) {
  return (
    <label className="group flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 bg-white p-3.5 transition hover:border-gray-300 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/40">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 transition group-has-[:checked]:bg-brand-100 group-has-[:checked]:text-brand-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-gray-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-5 text-gray-500">{description}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative mt-1 h-6 w-11 shrink-0 rounded-full bg-gray-300 transition peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 peer-focus-visible:ring-offset-2 after:absolute after:start-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:after:start-[1.375rem]" />
    </label>
  );
}

/* ---------- حقل مع أيقونة أو لاحقة ---------- */

export function AffixInput({ icon, suffix, className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode; suffix?: string }) {
  return (
    <div className="flex h-11 items-center rounded-lg border border-gray-300 bg-white transition focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
      {icon && <span className="flex shrink-0 ps-3 text-gray-400">{icon}</span>}
      <input {...props} className={`h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-gray-400 ${className}`} />
      {suffix && <span className="shrink-0 pe-3 text-xs font-bold text-gray-400">{suffix}</span>}
    </div>
  );
}
