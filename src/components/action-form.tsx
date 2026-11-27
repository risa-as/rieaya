"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { ConfirmDialog, type ConfirmTone } from "./confirm-dialog";
import { Spinner } from "./spinner";

export type ActionState = { ok?: string; error?: string } | null;

/** نموذج يعرض رسالة النجاح/الخطأ القادمة من الـ Server Action */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm font-semibold text-red-700">{state.error}</p>}
      {state?.ok && <p className="mt-3 rounded-lg bg-emerald-50 p-2.5 text-sm font-semibold text-emerald-700">{state.ok}</p>}
    </form>
  );
}

/**
 * زر إرسال مع:
 * - مؤشر انتظار (Spinner) أثناء تنفيذ الـ Server Action
 * - نافذة تأكيد مصممة بدل window.confirm (عند تمرير confirm)
 */
export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "جارٍ الحفظ...",
  confirm,
  confirmTitle,
  confirmLabel,
  tone,
  name,
  value,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  /** "..." = مؤشر فقط مع الحفاظ على عرض الزر */
  pendingText?: string;
  confirm?: string;
  confirmTitle?: string;
  confirmLabel?: string;
  /** يُستنتج تلقائياً من لون الزر إن لم يُحدد */
  tone?: ConfirmTone;
  name?: string;
  value?: string;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  const [asking, setAsking] = useState(false);
  const confirmed = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  const resolvedTone: ConfirmTone = tone ?? (/red|danger/.test(className) ? "danger" : "primary");
  const iconOnly = pendingText === "...";

  return (
    <>
      <button
        ref={btn}
        type="submit"
        name={name}
        value={value}
        disabled={pending}
        aria-busy={pending}
        aria-label={ariaLabel}
        className={`relative ${className} ${pending ? "cursor-wait" : ""}`}
        onClick={(e) => {
          if (!confirm) return;
          if (confirmed.current) {
            confirmed.current = false;
            return;
          }
          e.preventDefault();
          setAsking(true);
        }}
      >
        {pending && iconOnly ? (
          <>
            <span className="invisible contents">{children}</span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner />
            </span>
          </>
        ) : pending ? (
          <>
            <Spinner />
            {pendingText}
          </>
        ) : (
          children
        )}
      </button>

      {confirm && (
        <ConfirmDialog
          open={asking}
          tone={resolvedTone}
          title={confirmTitle}
          message={confirm}
          confirmLabel={confirmLabel}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            confirmed.current = true;
            btn.current?.form?.requestSubmit(btn.current);
          }}
        />
      )}
    </>
  );
}
