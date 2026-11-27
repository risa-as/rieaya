"use client";

import { useEffect, useRef } from "react";

export type ConfirmTone = "danger" | "primary";

const TONES = {
  danger: {
    badge: "bg-red-50 text-red-600 ring-red-100",
    button: "bg-red-600 hover:bg-red-700 focus-visible:ring-red-300",
    title: "هل أنت متأكد؟",
    label: "نعم، متابعة",
    icon: (
      <>
        <path d="M12 9v4M12 17h.01" />
        <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
      </>
    ),
  },
  primary: {
    badge: "bg-brand-50 text-brand-600 ring-brand-100",
    button: "bg-brand-600 hover:bg-brand-700 focus-visible:ring-brand-300",
    title: "تأكيد العملية",
    label: "تأكيد",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 12.5l2.5 2.5 4.5-5" />
      </>
    ),
  },
};

/**
 * نافذة تأكيد بتصميم النظام — تستخدم <dialog> الأصلي (طبقة علوية، Esc للإغلاق، حبس التركيز).
 */
export function ConfirmDialog({
  open,
  tone = "primary",
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  tone?: ConfirmTone;
  title?: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = TONES[tone];

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        // النقر على الخلفية يغلق النافذة
        if (e.target === e.currentTarget) onCancel();
      }}
      className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-sm overflow-visible rounded-2xl bg-transparent p-0 text-start text-gray-900 backdrop:bg-gray-950/50 backdrop:backdrop-blur-[2px]"
    >
      <div className="rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${t.badge}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
              {t.icon}
            </svg>
          </span>
          <div className="min-w-0 pt-0.5">
            <h3 className="text-base font-extrabold">{title ?? t.title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-gray-600">{message}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-gray-700 transition hover:bg-gray-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className={`h-10 rounded-lg px-5 text-sm font-bold text-white shadow-sm transition focus-visible:outline-none focus-visible:ring-4 ${t.button}`}
          >
            {confirmLabel ?? t.label}
          </button>
        </div>
      </div>
    </dialog>
  );
}
