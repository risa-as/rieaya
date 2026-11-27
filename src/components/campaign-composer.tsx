"use client";

import { useMemo, useRef, useState } from "react";
import { createCampaign } from "@/app/actions/messages";
import { fillSample, TEMPLATE_VARIABLES } from "@/lib/template";
import { ActionForm, SubmitButton } from "./action-form";

type Disease = { name: string; dot: string; count: number };
export type Recipient = { id: string; name: string; card: string; diseases: string[] };

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function presets() {
  const at = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const friday = () => {
    const d = new Date();
    d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
    d.setHours(10, 0, 0, 0);
    return d;
  };
  return [
    { label: "الليلة 8 م", date: () => at(new Date().getHours() >= 20 ? 1 : 0, 20) },
    { label: "غداً 10 ص", date: () => at(1, 10) },
    { label: "الجمعة 10 ص", date: friday },
  ];
}

function durationText(seconds: number) {
  if (seconds < 90) return "أقل من دقيقتين";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} دقيقة تقريباً`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${h} ساعة${rest ? ` و${rest} دقيقة` : ""} تقريباً`;
}

/** إنشاء حملة: الجمهور حسب المرض، النص بالمتغيرات، الوقت، مع معاينة وعدد المستلمين */
export function CampaignComposer({
  diseases,
  audience,
  templates,
  sample,
  rules,
  apiReady,
}: {
  diseases: Disease[];
  /** كل مريض يمكن مراسلته (لديه واتساب ولم يوقف الرسائل) */
  audience: Recipient[];
  templates: { id: string; name: string; body: string }[];
  sample: Record<string, string>;
  rules: { minDelay: number; maxDelay: number; windowStart: number; windowEnd: number; dailyLimit: number };
  apiReady: boolean;
}) {
  const [body, setBody] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [showList, setShowList] = useState(false);
  const [q, setQ] = useState("");
  const [when, setWhen] = useState<"now" | "scheduled">("scheduled");
  const [preset, setPreset] = useState<string | null>("غداً 10 ص");
  const ta = useRef<HTMLTextAreaElement>(null);
  const dt = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const opts = presets();

  // الجمهور حسب الأمراض المختارة، ثم يستبعد من ألغى الصيدلاني تحديدهم
  const matched = useMemo(
    () => (picked.length ? audience.filter((p) => p.diseases.some((d) => picked.includes(d))) : audience),
    [picked, audience],
  );
  const excludedHere = matched.filter((p) => excluded.includes(p.id)).length;
  const count = matched.length - excludedHere;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? matched.filter((p) => p.name.toLowerCase().includes(t) || p.card.toLowerCase().includes(t)) : matched;
  }, [matched, q]);
  const seconds = count * ((rules.minDelay + rules.maxDelay) / 2);
  const days = Math.ceil(count / Math.max(1, rules.dailyLimit));

  const setDate = (d: Date) => {
    if (!dt.current || !hidden.current) return;
    dt.current.value = toLocalInput(d);
    hidden.current.value = d.toISOString();
  };

  const insert = (key: string) => {
    const el = ta.current;
    if (!el) return;
    const s = el.selectionStart ?? body.length;
    const e = el.selectionEnd ?? s;
    setBody(body.slice(0, s) + key + body.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + key.length, s + key.length);
    });
  };

  return (
    <ActionForm
      action={async (prev, fd) => {
        const r = await createCampaign(prev, fd);
        if (r?.ok) {
          setBody("");
          setPicked([]);
          setExcluded([]);
          setShowList(false);
        }
        return r;
      }}
      resetOnSuccess
      className="space-y-5"
    >
      <input type="hidden" name="when" value={when} />

      {/* 1. العنوان */}
      <Step n={1} title="اسم الحملة" hint="للتنظيم فقط، لا يظهر للمريض">
        <input name="title" className="input" placeholder="مثال: تهنئة عيد الأضحى" required />
      </Step>

      {/* 2. الرسالة */}
      <Step n={2} title="نص الرسالة" hint={`${body.length} حرف`}>
        {templates.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBody(t.body)}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-bold text-gray-600 ring-1 ring-inset ring-gray-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
              >
                <svg {...i} className="h-3 w-3"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h5" /></svg>
                {t.name}
              </button>
            ))}
          </div>
        )}
        <div className="overflow-hidden rounded-lg border border-gray-300 bg-white transition focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
          <textarea
            ref={ta}
            name="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            placeholder="مرحباً {الاسم_الأول}، ..."
            className="block min-h-28 w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-6 outline-none placeholder:text-gray-400"
          />
          <div className="flex flex-wrap gap-1 border-t border-gray-100 bg-gray-50/80 p-2">
            {TEMPLATE_VARIABLES.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => insert(v.key)}
                className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-100 transition hover:bg-brand-50"
              >
                + {v.label}
              </button>
            ))}
          </div>
        </div>
        {body && !body.includes("{الاسم") && (
          <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-amber-700">
            <svg {...i} className="mt-px h-3.5 w-3.5 shrink-0"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /></svg>
            أضف اسم المريض لتكون كل رسالة مختلفة؛ الرسائل المتطابقة تزيد خطر حظر الرقم.
          </p>
        )}
        {body.trim() && (
          <div className="mt-3 rounded-lg bg-[#efeae2] p-3 ring-1 ring-inset ring-black/5">
            <div className="ms-auto w-fit max-w-[92%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-sm leading-6 text-gray-900 shadow-sm">
              <p className="whitespace-pre-wrap break-words">{fillSample(body, sample)}</p>
              <p className="mt-0.5 text-end text-[10px] text-gray-500">معاينة بمثال مريض</p>
            </div>
          </div>
        )}
      </Step>

      {/* 3. الجمهور */}
      <Step n={3} title="المستلمون" hint={picked.length ? "مرضى الأمراض المحددة" : "بدون تحديد = كل المرضى"}>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPicked([])}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold ring-1 ring-inset transition ${
              picked.length === 0 ? "bg-gray-900 text-white ring-gray-900" : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50"
            }`}
          >
            الجميع
            <span className="tabular-nums opacity-70">{audience.length}</span>
          </button>
          {diseases.map((d) => {
            const on = picked.includes(d.name);
            return (
              <label
                key={d.name}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-bold ring-1 ring-inset transition ${
                  on ? "bg-brand-50 text-brand-800 ring-brand-400" : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50"
                } ${d.count === 0 ? "opacity-50" : ""}`}
              >
                <input
                  type="checkbox"
                  name="diseases"
                  value={d.name}
                  checked={on}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, d.name] : p.filter((x) => x !== d.name)))}
                  className="sr-only"
                />
                <span className={`h-2 w-2 rounded-full ${d.dot}`} />
                {d.name}
                <span className="tabular-nums text-gray-400">{d.count}</span>
              </label>
            );
          })}
        </div>
        <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-inset ring-brand-100">
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            className="flex w-full items-center gap-3 bg-brand-50/70 px-3.5 py-2.5 text-start transition hover:bg-brand-50"
            aria-expanded={showList}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
              <svg {...i} className="h-[18px] w-[18px]"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 7M21.5 20c0-3-1.8-5.2-4.5-5.8" /></svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold leading-none text-brand-900">
                {count} <span className="text-sm">مريض</span>
                {excludedHere > 0 && <span className="ms-1.5 text-xs font-bold text-red-600">(استبعدت {excludedHere})</span>}
              </span>
              <span className="mt-0.5 block text-[11px] text-brand-800/70">ممن لديهم واتساب ولم يوقفوا الرسائل</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
              {showList ? "إخفاء" : "عرض الأسماء"}
              <svg {...i} className={`h-3 w-3 transition ${showList ? "rotate-180" : ""}`}><path d="M6 9l6 6 6-6" /></svg>
            </span>
          </button>

          {showList && (
            <div className="border-t border-brand-100 bg-white">
              <div className="flex items-center gap-2 border-b border-gray-100 p-2">
                <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md bg-gray-50 px-2.5 ring-1 ring-inset ring-gray-200 focus-within:ring-brand-300">
                  <svg {...i} className="h-3.5 w-3.5 shrink-0 text-gray-400"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="ابحث بالاسم أو الرقم..."
                    className="h-full min-w-0 flex-1 bg-transparent text-xs outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setExcluded((ex) => ex.filter((id) => !shown.some((p) => p.id === id)))}
                  className="h-9 shrink-0 rounded-md px-2 text-[11px] font-bold text-brand-700 hover:bg-brand-50"
                >
                  تحديد الكل
                </button>
                <button
                  type="button"
                  onClick={() => setExcluded((ex) => [...new Set([...ex, ...shown.map((p) => p.id)])])}
                  className="h-9 shrink-0 rounded-md px-2 text-[11px] font-bold text-gray-500 hover:bg-gray-100"
                >
                  إلغاء الكل
                </button>
              </div>
              {shown.length === 0 ? (
                <p className="p-4 text-center text-xs text-gray-400">لا يوجد مرضى مطابقون</p>
              ) : (
                <ul className="max-h-72 divide-y divide-gray-50 overflow-y-auto">
                  {shown.map((p) => {
                    const on = !excluded.includes(p.id);
                    return (
                      <li key={p.id}>
                        <label className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 transition hover:bg-gray-50 ${on ? "" : "bg-gray-50/70"}`}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) => setExcluded((ex) => (e.target.checked ? ex.filter((id) => id !== p.id) : [...ex, p.id]))}
                            className="h-4 w-4 shrink-0 accent-brand-600"
                          />
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${on ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-400"}`}>
                            {p.name.trim().slice(0, 2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-sm font-bold ${on ? "text-gray-900" : "text-gray-400 line-through"}`}>{p.name}</span>
                            <span className="block truncate text-[11px] text-gray-400">
                              <span dir="ltr">{p.card}</span>
                              {p.diseases.length > 0 && ` · ${p.diseases.join("، ")}`}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
        {/* المستبعدون ضمن الجمهور الحالي فقط */}
        {matched.filter((p) => excluded.includes(p.id)).map((p) => (
          <input key={p.id} type="hidden" name="exclude" value={p.id} />
        ))}
      </Step>

      {/* 4. الوقت */}
      <Step n={4} title="وقت الإرسال">
        <div className="grid h-10 grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
          {(["scheduled", "now"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWhen(w)}
              className={`rounded-md text-xs font-bold transition ${when === w ? "bg-white text-brand-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
            >
              {w === "now" ? "الآن" : "في موعد محدد"}
            </button>
          ))}
        </div>
        <div className={when === "now" ? "hidden" : "mt-2.5 space-y-2"}>
          <div className="flex flex-wrap gap-1.5">
            {opts.map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => {
                  setDate(o.date());
                  setPreset(o.label);
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                  preset === o.label ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-gray-600 ring-gray-200 hover:text-brand-700 hover:ring-brand-200"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <input
            type="datetime-local"
            className="input"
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
              setPreset(null);
            }}
          />
          <input ref={hidden} type="hidden" name="scheduledAt" />
        </div>

        <ul className="mt-3 space-y-1.5 rounded-lg bg-gray-50 p-3 text-xs text-gray-600 ring-1 ring-inset ring-gray-100">
          <Rule icon={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}>
            فاصل {rules.minDelay}–{rules.maxDelay} ثانية بين كل رسالة، مدة الإرسال <b className="text-gray-800">{durationText(seconds)}</b>
          </Rule>
          <Rule icon={<><path d="M12 3v2M12 19v2M5 12H3M21 12h-2" /><circle cx="12" cy="12" r="4" /></>}>
            يُرسل فقط بين الساعة {rules.windowStart}:00 و{rules.windowEnd}:00
          </Rule>
          <Rule icon={<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18" /></>}>
            حد يومي {rules.dailyLimit} رسالة{days > 1 && <b className="text-amber-700"> — ستكتمل خلال {days} أيام</b>}
          </Rule>
        </ul>
      </Step>

      <SubmitButton
        className="btn-primary h-12 w-full text-base"
        pendingText="جارٍ الإنشاء..."
        confirmTitle={when === "now" ? "بدء الحملة الآن؟" : "جدولة الحملة؟"}
        confirm={`ستُرسل الرسالة إلى ${count} مريض${picked.length ? ` (${picked.join("، ")})` : ""}${when === "now" ? " بدءاً من الآن." : " في الموعد المحدد."}`}
        confirmLabel={when === "now" ? "إرسال الآن" : "جدولة"}
      >
        <svg {...i} className="h-5 w-5 -scale-x-100"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>
        {when === "now" ? `إرسال الآن إلى ${count} مريض` : `جدولة الحملة لـ ${count} مريض`}
      </SubmitButton>
      {!apiReady && <p className="text-center text-xs font-semibold text-amber-700">لن تُرسل الحملة قبل ضبط مزود الإرسال في الإعدادات.</p>}
    </ActionForm>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white">{n}</span>
        <span className="text-sm font-extrabold text-gray-800">{title}</span>
        {hint && <span className="ms-auto text-[11px] text-gray-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Rule({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <svg {...i} className="mt-px h-3.5 w-3.5 shrink-0 text-gray-400">{icon}</svg>
      <span>{children}</span>
    </li>
  );
}
