"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { changePasswordAction } from "@/app/actions/settings";
import { Spinner } from "./spinner";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

type Target = { id: string; name: string; username: string; role: "ADMIN" | "STAFF" };

/** قوة كلمة المرور من 0 إلى 4 */
function strength(p: string) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/i.test(p) && /\d/.test(p)) s++;
  if (/[^a-z0-9]/i.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p))) s++;
  return p.length < 8 ? Math.min(s, 1) : s;
}
const LEVELS = [
  { label: "", bar: "bg-gray-200", text: "text-gray-400" },
  { label: "ضعيفة", bar: "bg-red-500", text: "text-red-600" },
  { label: "مقبولة", bar: "bg-amber-500", text: "text-amber-600" },
  { label: "جيدة", bar: "bg-brand-500", text: "text-brand-700" },
  { label: "قوية", bar: "bg-emerald-600", text: "text-emerald-700" },
];

/** كلمة مرور عشوائية سهلة القراءة (بدون الأحرف المتشابهة) */
function generate() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const a = new Uint32Array(12);
  crypto.getRandomValues(a);
  const s = Array.from(a, (n) => chars[n % chars.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

function Field({
  label,
  name,
  value,
  onChange,
  autoComplete,
  show,
  onToggle,
  autoFocus,
  invalid,
  hint,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  show: boolean;
  onToggle?: () => void;
  autoFocus?: boolean;
  invalid?: boolean;
  hint?: React.ReactNode;
}) {
  const [caps, setCaps] = useState(false);
  return (
    <div>
      <label className="mb-1.5 block text-xs font-bold text-gray-700" htmlFor={`pw-${name}`}>{label}</label>
      <div
        className={`flex h-11 items-center gap-2 rounded-lg border bg-white px-3 transition focus-within:ring-4 ${
          invalid ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100" : "border-gray-300 focus-within:border-brand-600 focus-within:ring-brand-100"
        }`}
      >
        <input
          id={`pw-${name}`}
          name={name}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          dir="ltr"
          required
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm tracking-wide outline-none placeholder:text-gray-300"
          placeholder="••••••••"
        />
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          >
            {show ? (
              <svg {...i} className="h-4 w-4"><path d="M17.9 17.9A10 10 0 0112 20c-7 0-10-8-10-8a18 18 0 015.1-5.9M9.9 4.2A9 9 0 0112 4c7 0 10 8 10 8a18 18 0 01-2.2 3.2M14.1 14.1a3 3 0 11-4.2-4.2M2 2l20 20" /></svg>
            ) : (
              <svg {...i} className="h-4 w-4"><path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8z" /><circle cx="12" cy="12" r="3" /></svg>
            )}
          </button>
        )}
      </div>
      {caps && <p className="mt-1 text-[11px] font-bold text-amber-600">زر Caps Lock مفعّل</p>}
      {hint}
    </div>
  );
}

function Submit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? <><Spinner /> جارٍ الحفظ...</> : "حفظ كلمة المرور"}
    </button>
  );
}

function PasswordForm({ target, self, onClose }: { target: Target; self: boolean; onClose: () => void }) {
  const [state, action] = useActionState(changePasswordAction, null);
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  const level = LEVELS[strength(pw)];
  const score = strength(pw);
  const mismatch = confirm.length > 0 && confirm !== pw;
  const ready = pw.length >= 8 && pw === confirm && (!self || current.length > 0);

  if (state?.ok) {
    return (
      <div className="flex flex-col items-center px-2 py-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50 [animation:saved-flash_.5s_ease-out]">
          <svg {...i} strokeWidth={2.6} className="h-7 w-7"><path d="M20 6L9 17l-5-5" /></svg>
        </span>
        <h3 className="mt-4 text-base font-extrabold text-gray-900">تم تغيير كلمة المرور</h3>
        <p className="mt-1.5 max-w-xs text-sm leading-6 text-gray-600">{state.ok}</p>
        {!self && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800 ring-1 ring-inset ring-amber-200">
            أبلغ {target.name} بكلمة المرور الجديدة بشكل خاص (ليس في مجموعة عامة).
          </p>
        )}
        <button type="button" onClick={onClose} autoFocus className="mt-5 h-10 w-full rounded-lg bg-gray-900 text-sm font-bold text-white transition hover:bg-gray-800">
          تم
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={target.id} />
      {/* حقل اسم المستخدم لمدير كلمات المرور في المتصفح */}
      <input type="text" name="username" value={target.username} autoComplete="username" readOnly hidden />

      {self && (
        <Field label="كلمة المرور الحالية" name="current" value={current} onChange={setCurrent} autoComplete="current-password" show={show} autoFocus />
      )}

      <Field
        label="كلمة المرور الجديدة"
        name="password"
        value={pw}
        onChange={(v) => { setPw(v); setCopied(false); }}
        autoComplete="new-password"
        show={show}
        onToggle={() => setShow((v) => !v)}
        autoFocus={!self}
        hint={
          <div className="mt-2 flex items-center gap-2">
            <div className="flex flex-1 gap-1" aria-hidden>
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${n <= score ? level.bar : "bg-gray-200"}`} />
              ))}
            </div>
            <span className={`w-12 text-end text-[11px] font-bold ${pw ? level.text : "text-gray-400"}`}>
              {pw ? (pw.length < 8 ? `${pw.length}/8` : level.label) : "8+ أحرف"}
            </span>
          </div>
        }
      />

      <Field
        label="تأكيد كلمة المرور"
        name="confirm"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        show={show}
        invalid={mismatch}
        hint={
          confirm.length > 0 && (
            <p className={`mt-1 flex items-center gap-1 text-[11px] font-bold ${mismatch ? "text-red-600" : "text-emerald-600"}`}>
              <svg {...i} className="h-3 w-3">{mismatch ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M20 6L9 17l-5-5" />}</svg>
              {mismatch ? "غير متطابقة" : "متطابقة"}
            </p>
          )
        }
      />

      {!self && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { const g = generate(); setPw(g); setConfirm(g); setShow(true); setCopied(false); }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gray-50 px-2.5 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-gray-100"
          >
            <svg {...i} className="h-3.5 w-3.5"><path d="M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5" /></svg>
            توليد كلمة مرور قوية
          </button>
          {pw.length >= 8 && pw === confirm && (
            <button
              type="button"
              onClick={async () => { try { await navigator.clipboard.writeText(pw); setCopied(true); } catch {} }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-brand-700 transition hover:bg-brand-50"
            >
              <svg {...i} className="h-3.5 w-3.5">{copied ? <path d="M20 6L9 17l-5-5" /> : <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 012-2h10" /></>}</svg>
              {copied ? "تم النسخ" : "نسخ"}
            </button>
          )}
        </div>
      )}

      <p className="flex items-start gap-1.5 rounded-lg bg-gray-50 px-3 py-2 text-[11px] leading-5 text-gray-500">
        <svg {...i} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
        {self ? "سيُسجَّل خروج حسابك من أي جهاز آخر، وتبقى مسجلاً على هذا الجهاز." : `سيُسجَّل خروج ${target.name} من كل الأجهزة، ويدخل بالكلمة الجديدة.`}
      </p>

      {state?.error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700 ring-1 ring-inset ring-red-200">
          <svg {...i} className="h-4 w-4 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="h-10 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-gray-700 transition hover:bg-gray-50">
          إلغاء
        </button>
        <Submit disabled={!ready} />
      </div>
    </form>
  );
}

/** زر «كلمة المرور» + نافذة تغييرها (في قائمة المستخدمين بالإعدادات) */
export function PasswordDialog({ target, self }: { target: Target; self: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // مفتاح جديد عند كل فتح ⇐ نموذج نظيف
  const [round, setRound] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const show = () => { setRound((r) => r + 1); setOpen(true); };
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={show}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
      >
        <svg {...i} className="h-3.5 w-3.5"><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2L20 3M17 6l3 3M15 8l2 2" /></svg>
        {self ? "تغيير كلمة المرور" : "كلمة المرور"}
      </button>

      <dialog
        ref={ref}
        onCancel={(e) => { e.preventDefault(); close(); }}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md overflow-visible rounded-2xl bg-transparent p-0 text-start text-gray-900 backdrop:bg-gray-950/50 backdrop:backdrop-blur-[2px]"
        dir="rtl"
      >
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5">
          {/* رأس النافذة: المستخدم المعني */}
          <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-l from-brand-50/70 to-white px-5 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
              <svg {...i} className="h-5 w-5"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /><path d="M12 15v2" /></svg>
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold">{self ? "تغيير كلمة المرور" : "تعيين كلمة مرور جديدة"}</h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                <span className="font-bold text-gray-700">{target.name}</span>
                <span dir="ltr">@{target.username}</span>
                <span className={`rounded px-1.5 py-px text-[10px] font-bold ring-1 ring-inset ${target.role === "ADMIN" ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-gray-50 text-gray-600 ring-gray-200"}`}>
                  {target.role === "ADMIN" ? "مدير" : "موظف"}
                </span>
              </p>
            </div>
            <button type="button" onClick={close} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700" aria-label="إغلاق">
              <svg {...i} className="h-4 w-4"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="p-5">{open && <PasswordForm key={round} target={target} self={self} onClose={close} />}</div>
        </div>
      </dialog>
    </>
  );
}
