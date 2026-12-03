"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type SelectOption = {
  value: string;
  label: string;
  /** سطر وصفي صغير تحت الخيار */
  hint?: string;
  /** لون نقطة بجانب الخيار (صنف Tailwind مثل bg-red-500) */
  dot?: string;
  disabled?: boolean;
};

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/**
 * قائمة اختيار مصممة بديلة لـ <select>:
 * - على الحاسبة: قائمة منسدلة تحت الحقل، وعلى الموبايل: لوحة تنزلق من الأسفل
 * - بحث داخل القوائم الطويلة، تنقّل بالأسهم، Enter، Esc
 * - تعمل داخل النماذج (حقل مخفي بنفس الاسم) وتعود للقيمة الأصلية عند reset
 */
export function Select({
  name,
  options,
  defaultValue = "",
  value: controlled,
  onChange,
  placeholder = "اختر...",
  title,
  required,
  searchable,
  autoSubmit,
  icon,
  className = "",
  triggerClassName,
  ariaLabel,
  id,
}: {
  name?: string;
  options: SelectOption[];
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  /** عنوان اللوحة على الموبايل */
  title?: string;
  required?: boolean;
  searchable?: boolean;
  /** إرسال النموذج تلقائياً عند الاختيار (للفلاتر) */
  autoSubmit?: boolean;
  icon?: ReactNode;
  className?: string;
  /** تخصيص شكل الزر بالكامل (بدلاً من شكل الحقل الافتراضي) */
  triggerClassName?: string;
  ariaLabel?: string;
  id?: string;
}) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const [mobile, setMobile] = useState(false);
  /** مكان رسم القائمة: body، أو النافذة (<dialog>) التي يقع فيها الحقل */
  const [host, setHost] = useState<HTMLElement | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const uid = useId();

  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t) || o.hint?.toLowerCase().includes(t)) : options;
  }, [options, q]);

  const choose = useCallback(
    (o: SelectOption) => {
      if (o.disabled) return;
      if (controlled === undefined) setInner(o.value);
      onChange?.(o.value);
      setOpen(false);
      setQ("");
      btn.current?.focus();
      if (autoSubmit) {
        // ننتظر تحديث الحقل المخفي ثم نرسل
        requestAnimationFrame(() => {
          if (hidden.current) hidden.current.value = o.value;
          hidden.current?.form?.requestSubmit();
        });
      }
    },
    [controlled, onChange, autoSubmit],
  );

  // العودة للقيمة الأصلية عند reset للنموذج
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const onReset = () => controlled === undefined && setInner(defaultValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue, controlled]);

  // موضع القائمة على الحاسبة
  const place = useCallback(() => {
    const b = btn.current?.getBoundingClientRect();
    if (!b) return;
    const isMobile = window.innerWidth < 640;
    setMobile(isMobile);
    const below = window.innerHeight - b.bottom;
    const up = below < 280 && b.top > below;
    setPos({ top: up ? b.top - 6 : b.bottom + 6, left: b.left, width: Math.max(b.width, 220), up });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
     
  }, [open, place]);

  useEffect(() => {
    if (open && searchable && !mobile) search.current?.focus();
  }, [open, searchable, mobile]);

  // إغلاق عند الضغط خارج القائمة
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || list.current?.closest("[data-select-panel]")?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // تمرير الخيار النشط إلى الظهور
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const openMenu = () => {
    setHost(btn.current?.closest("dialog") ?? document.body);
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setQ("");
    setOpen(true);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (shown[active]) choose(shown[active]); }
    else if (e.key === "Tab") setOpen(false);
  };

  const panel = open && pos && (
    <div data-select-panel onKeyDown={onKey}>
      {mobile && <div className="fixed inset-0 z-[90] bg-gray-950/40 backdrop-blur-[2px] [animation:sel-fade_.15s_ease-out]" onClick={() => setOpen(false)} />}
      <div
        className={
          mobile
            ? "fixed inset-x-0 bottom-0 z-[91] flex max-h-[75vh] flex-col rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl [animation:sel-up_.2s_cubic-bezier(.2,.9,.3,1)]"
            : "fixed z-[91] flex max-h-72 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl shadow-gray-900/10 [animation:sel-pop_.12s_ease-out]"
        }
        style={mobile ? undefined : { top: pos.up ? undefined : pos.top, bottom: pos.up ? window.innerHeight - pos.top : undefined, left: Math.min(pos.left, window.innerWidth - pos.width - 8), width: pos.width }}
        dir="rtl"
      >
        {mobile && (
          <div className="flex items-center justify-between border-b border-gray-100 px-4 pb-3 pt-2">
            <span className="absolute inset-x-0 top-1.5 mx-auto h-1 w-10 rounded-full bg-gray-200" />
            <p className="mt-2 font-extrabold text-gray-900">{title ?? ariaLabel ?? placeholder}</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-2 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500" aria-label="إغلاق">
              <svg {...i} className="h-4 w-4"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>
        )}
        {searchable && (
          <div className="border-b border-gray-100 p-2">
            <label className="flex h-10 items-center gap-2 rounded-lg bg-gray-50 px-3 ring-1 ring-inset ring-gray-200 focus-within:ring-2 focus-within:ring-brand-300">
              <svg {...i} className="h-4 w-4 shrink-0 text-gray-400"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <input
                ref={search}
                value={q}
                onChange={(e) => { setQ(e.target.value); setActive(0); }}
                placeholder="ابحث..."
                className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          </div>
        )}
        <ul ref={list} role="listbox" id={uid} aria-label={ariaLabel ?? title} className={`overflow-y-auto overscroll-contain ${mobile ? "p-2" : "p-1.5"}`}>
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-400">لا توجد نتائج</li>}
          {shown.map((o, k) => {
            const sel = o.value === value;
            return (
              <li
                key={o.value + k}
                data-idx={k}
                role="option"
                aria-selected={sel}
                aria-disabled={o.disabled}
                onPointerEnter={() => setActive(k)}
                onClick={() => choose(o)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 ${mobile ? "min-h-12 py-2.5 text-[15px]" : "min-h-9 py-2 text-sm"} transition ${
                  o.disabled ? "cursor-not-allowed opacity-40" : k === active ? "bg-brand-50 text-brand-800" : "text-gray-700"
                } ${sel ? "font-extrabold" : "font-semibold"}`}
              >
                {o.dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${o.dot}`} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{o.label}</span>
                  {o.hint && <span className="block truncate text-[11px] font-medium text-gray-400">{o.hint}</span>}
                </span>
                {sel && <svg {...i} strokeWidth={2.6} className="h-4 w-4 shrink-0 text-brand-600"><path d="M20 6L9 17l-5-5" /></svg>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={btn}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={uid}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
        className={
          triggerClassName ??
          `flex h-11 w-full items-center gap-2 rounded-lg border bg-white px-3.5 text-start text-sm transition ${
            open ? "border-brand-600 ring-2 ring-brand-200" : "border-gray-300 hover:border-gray-400"
          }`
        }
      >
        {icon}
        {selected?.dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${selected.dot}`} />}
        <span className={`min-w-0 flex-1 truncate ${selected ? "font-semibold text-gray-800" : "text-gray-400"}`}>{selected?.label ?? placeholder}</span>
        <svg {...i} className={`h-4 w-4 shrink-0 text-gray-400 transition ${open ? "rotate-180 text-brand-600" : ""}`}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {/* حقل يحمل القيمة للنموذج (وحقل تحقق إن كان مطلوباً) */}
      {name && <input ref={hidden} type="hidden" name={name} value={value} />}
      {!name && <input ref={hidden} type="hidden" value={value} />}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onInvalid={() => btn.current?.focus()}
          className="pointer-events-none absolute bottom-0 start-1/2 h-px w-px opacity-0"
        />
      )}
      {/* داخل نافذة <dialog> نضع القائمة فيها، وإلا ستظهر تحت طبقة النافذة */}
      {host && panel ? createPortal(panel, host) : null}
    </div>
  );
}
