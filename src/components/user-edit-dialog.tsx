"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { updateUserAction } from "@/app/actions/settings";
import { Select } from "./select";
import { Spinner } from "./spinner";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

type Target = { id: string; name: string; username: string; role: "ADMIN" | "STAFF" };

function Submit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? <><Spinner /> جارٍ الحفظ...</> : "حفظ التعديلات"}
    </button>
  );
}

function EditForm({ target: live, self, onClose }: { target: Target; self: boolean; onClose: () => void }) {
  // نثبّت القيم الأصلية عند الفتح (الصفحة تتحدث بعد الحفظ)
  const [target] = useState(live);
  const [state, action] = useActionState(updateUserAction, null);
  const [name, setName] = useState(target.name);
  const [username, setUsername] = useState(target.username);
  const [role, setRole] = useState<string>(target.role);

  const clean = username.trim().toLowerCase();
  const validUser = /^[a-z0-9._-]{3,30}$/.test(clean);
  const changed = name.trim() !== target.name || clean !== target.username || role !== target.role;
  const usernameChanged = clean !== target.username;

  if (state?.ok) {
    return (
      <div className="flex flex-col items-center px-2 py-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50 [animation:saved-flash_.5s_ease-out]">
          <svg {...i} strokeWidth={2.6} className="h-7 w-7"><path d="M20 6L9 17l-5-5" /></svg>
        </span>
        <h3 className="mt-4 text-base font-extrabold text-gray-900">تم حفظ التعديلات</h3>
        <p className="mt-1.5 max-w-xs text-sm leading-6 text-gray-600">{state.ok}</p>
        {usernameChanged && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800 ring-1 ring-inset ring-amber-200">
            {self ? "استخدم اسم الدخول الجديد في المرة القادمة." : `أبلغ ${name.trim()} أن يدخل باسم الدخول الجديد.`} كلمة المرور لم تتغير.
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

      <div>
        <label className="mb-1.5 block text-xs font-bold text-gray-700" htmlFor="ue-name">الاسم الظاهر</label>
        <div className="flex h-11 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 transition focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100">
          <svg {...i} className="h-4 w-4 shrink-0 text-gray-400"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
          <input id="ue-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus className="h-full min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" />
        </div>
        <p className="mt-1 text-[11px] text-gray-400">يظهر في الشريط العلوي وفي سجل الصرف والرسائل.</p>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-gray-700" htmlFor="ue-username">اسم الدخول</label>
        <div
          className={`flex h-11 items-center gap-1 rounded-lg border bg-white px-3 transition focus-within:ring-4 ${
            clean && !validUser ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100" : "border-gray-300 focus-within:border-brand-600 focus-within:ring-brand-100"
          }`}
          dir="ltr"
        >
          <span className="font-mono text-sm text-gray-400">@</span>
          <input
            id="ue-username"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s/g, "").toLowerCase())}
            maxLength={30}
            required
            autoComplete="off"
            spellCheck={false}
            className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm font-semibold outline-none"
          />
          {usernameChanged && validUser && <span className="rounded bg-amber-50 px-1.5 py-px text-[10px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200">جديد</span>}
        </div>
        <p className={`mt-1 text-[11px] ${clean && !validUser ? "font-bold text-red-600" : "text-gray-400"}`}>
          أحرف إنجليزية صغيرة وأرقام و . _ - فقط (3 أحرف على الأقل).
        </p>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-gray-700">الصلاحية</span>
        {self ? (
          <p className="flex h-11 items-center gap-2 rounded-lg bg-gray-50 px-3 text-sm font-semibold text-gray-500 ring-1 ring-inset ring-gray-200">
            <svg {...i} className="h-4 w-4 text-gray-400"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
            مدير — لا يمكنك تغيير صلاحية حسابك
          </p>
        ) : (
          <Select
            name="role"
            value={role}
            onChange={setRole}
            ariaLabel="الصلاحية"
            title="صلاحية المستخدم"
            options={[
              { value: "STAFF", label: "موظف", hint: "الصرف والمرضى والرسائل" },
              { value: "ADMIN", label: "مدير", hint: "كل الصلاحيات والإعدادات" },
            ]}
          />
        )}
      </div>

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
        <Submit disabled={!changed || !validUser || !name.trim()} />
      </div>
    </form>
  );
}

/** زر «تعديل» + نافذة تعديل بيانات المستخدم */
export function UserEditDialog({ target, self }: { target: Target; self: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={() => { setRound((r) => r + 1); setOpen(true); }}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
      >
        <svg {...i} className="h-3.5 w-3.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></svg>
        تعديل
      </button>

      <dialog
        ref={ref}
        onCancel={(e) => { e.preventDefault(); close(); }}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md overflow-visible rounded-2xl bg-transparent p-0 text-start text-gray-900 backdrop:bg-gray-950/50 backdrop:backdrop-blur-[2px]"
        dir="rtl"
      >
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5">
          <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-l from-brand-50/70 to-white px-5 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
              <svg {...i} className="h-5 w-5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></svg>
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold">تعديل بيانات المستخدم</h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                <span className="font-bold text-gray-700">{target.name}</span>
                <span dir="ltr">@{target.username}</span>
              </p>
            </div>
            <button type="button" onClick={close} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700" aria-label="إغلاق">
              <svg {...i} className="h-4 w-4"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="p-5">{open && <EditForm key={round} target={target} self={self} onClose={close} />}</div>
        </div>
      </dialog>
    </>
  );
}
