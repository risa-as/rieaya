"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import { recordManual, sendViaApi } from "@/app/actions/messages";
import { addSchedule } from "@/app/actions/patients";
import { ActionForm, SubmitButton, type ActionState } from "./action-form";

type Template = { id: string; name: string; body: string };

const VARS: { key: string; label: string }[] = [
  { key: "{الاسم}", label: "الاسم" },
  { key: "{الاسم_الأول}", label: "الاسم الأول" },
  { key: "{موعد_الاستلام}", label: "موعد الاستلام" },
  { key: "{الأدوية}", label: "الأدوية" },
  { key: "{الرقم}", label: "رقم الهوية" },
  { key: "{الصيدلية}", label: "الصيدلية" },
];

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const WA_PATH =
  "M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.2-.7-2.7-1.1-4.4-3.8-4.6-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z";

function fill(body: string, vars: Record<string, string>) {
  return Object.entries(vars).reduce((t, [k, v]) => t.split(k).join(v), body);
}

/** إدراج نص في موضع المؤشر داخل حقل نص */
function insertAt(el: HTMLTextAreaElement, text: string) {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const next = el.value.slice(0, start) + text + el.value.slice(end);
  el.focus();
  requestAnimationFrame(() => el.setSelectionRange(start + text.length, start + text.length));
  return next;
}

/* ---------- أجزاء مشتركة ---------- */

function TemplateChips({ templates, onPick }: { templates: Template[]; onPick: (body: string) => void }) {
  if (templates.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-500">
        <svg {...i} className="h-3.5 w-3.5"><path d="M4 5h16v14H4z" /><path d="M8 9h8M8 13h5" /></svg>
        قوالب جاهزة
      </p>
      <div className="flex flex-wrap gap-1.5">
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPick(t.body)}
            className="rounded-md bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
          >
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** حقل الرسالة مع شريط المتغيرات وعدّاد الأحرف */
function MessageBox({
  taRef,
  value,
  onChange,
  name,
  placeholder,
}: {
  taRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
  name?: string;
  placeholder: string;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-gray-300 bg-white transition focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
      <textarea
        ref={taRef}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="block min-h-28 w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-6 outline-none placeholder:text-gray-400"
      />
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] border-t border-gray-100 bg-gray-50/80 px-2 py-1.5">
        <span className="shrink-0 ps-1 text-[11px] font-bold text-gray-400">أدرج:</span>
        {VARS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => taRef.current && onChange(insertAt(taRef.current, v.key))}
            className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-100 transition hover:bg-brand-50"
          >
            {v.label}
          </button>
        ))}
        <span className="ms-auto shrink-0 ps-2 text-[11px] tabular-nums text-gray-400">{value.length}</span>
      </div>
    </div>
  );
}

/** معاينة بشكل فقاعة واتساب */
function Bubble({ text, meta }: { text: string; meta: ReactNode }) {
  return (
    <div className="rounded-lg bg-[#efeae2] p-3 ring-1 ring-inset ring-black/5">
      <div className="ms-auto w-fit max-w-[88%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-sm leading-6 text-gray-900 shadow-sm">
        <p className="whitespace-pre-wrap break-words">{text}</p>
        <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-gray-500">{meta}</p>
      </div>
    </div>
  );
}

function Notice({ tone, children }: { tone: "error" | "ok" | "warn"; children: ReactNode }) {
  const s = {
    error: "bg-red-50 text-red-700 ring-red-200",
    ok: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    warn: "bg-amber-50 text-amber-800 ring-amber-200",
  }[tone];
  return <div className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ring-1 ring-inset ${s}`}>{children}</div>;
}

/* ====================== إرسال واتساب الآن ====================== */

export function WhatsAppComposer({
  patientId,
  phone,
  phoneLabel,
  optIn,
  templates,
  vars,
  apiReady,
}: {
  patientId: string;
  phone: string | null;
  phoneLabel?: string;
  optIn: boolean;
  templates: Template[];
  vars: Record<string, string>;
  apiReady: boolean;
}) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const ta = useRef<HTMLTextAreaElement>(null);
  const finalText = useMemo(() => fill(text, vars), [text, vars]);
  const name = vars["{الاسم}"] ?? "";

  if (!phone) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-200 p-6 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden><path d={WA_PATH} /></svg>
        </span>
        <p className="font-bold text-gray-800">لا يوجد رقم واتساب</p>
        <p className="text-sm text-gray-500">أضف رقم الهاتف من صفحة تعديل المريض.</p>
      </div>
    );
  }

  const openManual = () => {
    if (!finalText.trim()) return setResult({ error: "اكتب نص الرسالة أولاً" });
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(finalText)}`, "_blank", "noopener");
    start(async () => setResult(await recordManual({ patientId, body: finalText })));
  };
  const sendApi = () => {
    if (!finalText.trim()) return setResult({ error: "اكتب نص الرسالة أولاً" });
    start(async () => {
      const r = await sendViaApi({ patientId, body: finalText });
      setResult(r);
      if (r?.ok) setText("");
    });
  };

  return (
    <div className="space-y-4">
      {/* المستلم */}
      <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-2.5 ring-1 ring-inset ring-gray-100">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-white">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden><path d={WA_PATH} /></svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-gray-900">{name}</p>
          <p className="text-xs text-gray-500" dir="ltr">{phoneLabel ?? phone}</p>
        </div>
        {optIn ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            يستقبل الرسائل
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700 ring-1 ring-inset ring-red-200">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            أوقف الرسائل
          </span>
        )}
      </div>

      <TemplateChips templates={templates} onPick={setText} />
      <MessageBox taRef={ta} value={text} onChange={setText} placeholder="اكتب الرسالة هنا..." />

      {finalText.trim() && (
        <div>
          <p className="mb-1.5 text-xs font-bold text-gray-500">كما ستصل للمريض</p>
          <Bubble
            text={finalText}
            meta={
              <>
                الآن
                <svg {...i} className="h-3.5 w-3.5 text-sky-500"><path d="M2 13l4 4L14 7M10 15l2 2 10-10" /></svg>
              </>
            }
          />
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={openManual} disabled={pending} className="btn h-11 bg-[#25d366] text-white hover:bg-[#1ebe5b] disabled:opacity-60">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden><path d={WA_PATH} /></svg>
          فتح في واتساب
        </button>
        <button
          type="button"
          onClick={sendApi}
          disabled={pending || !apiReady || !optIn}
          className="btn h-11 bg-gray-900 text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
        >
          {pending ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <svg {...i} className="h-4 w-4 -scale-x-100"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>
          )}
          {pending ? "جارٍ الإرسال..." : "إرسال تلقائي"}
        </button>
      </div>
      <p className="text-xs leading-5 text-gray-400">
        «فتح في واتساب» يفتح المحادثة لترسلها بنفسك، و«إرسال تلقائي» يرسلها النظام مباشرة.
        {!apiReady && (
          <>
            {" "}
            <Link href="/settings" className="whitespace-nowrap font-bold text-brand-700 hover:underline">اضبط مزود الإرسال ←</Link>
          </>
        )}
      </p>

      {result?.error && <Notice tone="error">{result.error}</Notice>}
      {result?.ok && <Notice tone="ok">{result.ok}</Notice>}
    </div>
  );
}

/* ====================== رسالة مجدولة ====================== */

const REPEATS = [
  { value: "NONE", label: "مرة واحدة" },
  { value: "DAILY", label: "يومياً" },
  { value: "WEEKLY", label: "أسبوعياً" },
  { value: "MONTHLY", label: "شهرياً" },
];

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** أوقات سريعة تُحسب على جهاز المستخدم */
function presets(refillAt: string | null) {
  const at = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const list: { label: string; date: () => Date }[] = [
    { label: "بعد ساعة", date: () => new Date(Date.now() + 3600000) },
    { label: "غداً 10 ص", date: () => at(1, 10) },
    { label: "بعد أسبوع", date: () => at(7, 10) },
  ];
  if (refillAt) {
    list.push({
      label: "قبل الاستلام بيوم",
      date: () => {
        const d = new Date(refillAt);
        d.setDate(d.getDate() - 1);
        d.setHours(10, 0, 0, 0);
        return d;
      },
    });
  }
  return list;
}

export function ScheduleComposer({ patientId, templates, refillAt, apiReady }: { patientId: string; templates: Template[]; refillAt: string | null; apiReady: boolean }) {
  const [text, setText] = useState("");
  const [active, setActive] = useState<string | null>("غداً 10 ص");
  const ta = useRef<HTMLTextAreaElement>(null);
  const dt = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const opts = presets(refillAt);

  const setWhen = (d: Date) => {
    if (!dt.current || !hidden.current) return;
    dt.current.value = toLocalInput(d);
    hidden.current.value = d.toISOString();
  };

  return (
    <ActionForm action={async (prev, fd) => {
      const r = await addSchedule(prev, fd);
      if (r?.ok) setText("");
      return r;
    }} className="space-y-4">
      <input type="hidden" name="patientId" value={patientId} />

      {!apiReady && (
        <Notice tone="warn">
          <svg {...i} className="mt-0.5 h-4 w-4 shrink-0"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>
          <span>
            الرسائل المجدولة تُرسل تلقائياً عبر مزود الإرسال، وهو غير مُعد بعد.{" "}
            <Link href="/settings" className="underline underline-offset-4">الإعدادات ←</Link>
          </span>
        </Notice>
      )}

      <TemplateChips templates={templates} onPick={setText} />
      <MessageBox taRef={ta} value={text} onChange={setText} name="body" placeholder="نص الرسالة... مثال: مرحباً {الاسم_الأول}، موعد استلام أدويتك {موعد_الاستلام}" />

      {/* موعد الإرسال */}
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-500">
          <svg {...i} className="h-3.5 w-3.5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          موعد الإرسال
        </p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {opts.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => {
                setWhen(o.date());
                setActive(o.label);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                active === o.label ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-gray-600 ring-gray-200 hover:text-brand-700 hover:ring-brand-200"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <input
          type="datetime-local"
          className="input"
          required
          ref={(el) => {
            dt.current = el;
            if (el && !el.value) {
              const d = opts[1].date();
              el.defaultValue = toLocalInput(d);
              if (hidden.current) hidden.current.value = hidden.current.defaultValue = d.toISOString();
            }
          }}
          onChange={(e) => {
            if (hidden.current) hidden.current.value = e.currentTarget.value ? new Date(e.currentTarget.value).toISOString() : "";
            setActive(null);
          }}
        />
        <input ref={hidden} type="hidden" name="nextRunAt" />
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-500">
          <svg {...i} className="h-3.5 w-3.5"><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 01-4 4H3" /></svg>
          التكرار
        </p>
        <div className="grid h-10 grid-cols-4 gap-1 rounded-lg bg-gray-100 p-1">
          {REPEATS.map((r) => (
            <label key={r.value} className="cursor-pointer">
              <input type="radio" name="repeat" value={r.value} defaultChecked={r.value === "NONE"} className="peer sr-only" />
              <span className="flex h-full items-center justify-center rounded-md text-xs font-bold text-gray-500 transition hover:text-gray-800 peer-checked:bg-white peer-checked:text-brand-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400">
                {r.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      <SubmitButton className="btn-primary h-11 w-full">
        <svg {...i} className="h-4 w-4"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3" /></svg>
        جدولة الرسالة
      </SubmitButton>
    </ActionForm>
  );
}
