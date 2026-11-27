"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { saveTemplate } from "@/app/actions/messages";
import { fillSample, TEMPLATE_VARIABLES } from "@/lib/template";
import { ActionForm, SubmitButton } from "./action-form";

export const TEMPLATE_CATEGORIES = [
  { value: "REMINDER", label: "تذكير" },
  { value: "GENERAL", label: "عامة" },
  { value: "MARKETING", label: "مناسبات" },
] as const;

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** محرر قالب: الاسم والنوع والنص مع شريط المتغيرات ومعاينة واتساب حيّة */
export function TemplateEditor({
  template,
  sample,
}: {
  template?: { id: string; name: string; body: string; category: string };
  sample: Record<string, string>;
}) {
  const [body, setBody] = useState(template?.body ?? "");
  const ta = useRef<HTMLTextAreaElement>(null);
  const editing = !!template;
  const router = useRouter();

  const insert = (key: string) => {
    const el = ta.current;
    if (!el) return;
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? start;
    setBody(body.slice(0, start) + key + body.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + key.length, start + key.length);
    });
  };

  return (
    <ActionForm
      action={async (prev, fd) => {
        const r = await saveTemplate(prev, fd);
        if (r?.ok && !editing) setBody("");
        // بعد حفظ التعديل: الخروج من وضع التعديل وإبراز البطاقة المحفوظة
        if (r?.ok && template) {
          router.replace(`/messages/templates?saved=${template.id}#tpl-${template.id}`);
          return null;
        }
        return r;
      }}
      resetOnSuccess={!editing}
      className="space-y-4"
    >
      {template && <input type="hidden" name="id" value={template.id} />}

      <div>
        <label className="label" htmlFor="tpl-name">اسم القالب</label>
        <input id="tpl-name" name="name" className="input" defaultValue={template?.name} placeholder="مثال: تهنئة بالعيد" required />
      </div>

      <div>
        <span className="label">النوع</span>
        <div className="grid h-10 grid-cols-3 gap-1 rounded-lg bg-gray-100 p-1">
          {TEMPLATE_CATEGORIES.map((c) => (
            <label key={c.value} className="cursor-pointer">
              <input type="radio" name="category" value={c.value} defaultChecked={(template?.category ?? "GENERAL") === c.value} className="peer sr-only" />
              <span className="flex h-full items-center justify-center rounded-md text-xs font-bold text-gray-500 transition hover:text-gray-800 peer-checked:bg-white peer-checked:text-brand-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400">
                {c.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-bold text-gray-700" htmlFor="tpl-body">نص الرسالة</label>
          <span className="text-[11px] tabular-nums text-gray-400">{body.length} حرف</span>
        </div>
        <div className="overflow-hidden rounded-lg border border-gray-300 bg-white transition focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
          <textarea
            ref={ta}
            id="tpl-body"
            name="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            placeholder="مرحباً {الاسم_الأول}، ..."
            className="block min-h-32 w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-6 outline-none placeholder:text-gray-400"
          />
          <div className="border-t border-gray-100 bg-gray-50/80 p-2">
            <p className="mb-1.5 flex items-center gap-1 px-0.5 text-[11px] font-bold text-gray-400">
              <svg {...i} className="h-3 w-3"><path d="M12 5v14M5 12h14" /></svg>
              اضغط لإدراج بيانات المريض تلقائياً:
            </p>
            <div className="flex flex-wrap gap-1">
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => insert(v.key)}
                  className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-100 transition hover:bg-brand-50"
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* المعاينة */}
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-500">
          <svg {...i} className="h-3.5 w-3.5"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          معاينة بمثال مريض
        </p>
        <div className="rounded-lg bg-[#efeae2] p-3 ring-1 ring-inset ring-black/5">
          {body.trim() ? (
            <div className="ms-auto w-fit max-w-[92%] rounded-lg rounded-se-sm bg-[#d9fdd3] px-3 py-2 text-sm leading-6 text-gray-900 shadow-sm">
              <p className="whitespace-pre-wrap break-words">{fillSample(body, sample)}</p>
              <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-gray-500">
                10:30 ص
                <svg {...i} className="h-3.5 w-3.5 text-sky-500"><path d="M2 13l4 4L14 7M10 15l2 2 10-10" /></svg>
              </p>
            </div>
          ) : (
            <p className="py-4 text-center text-xs text-gray-500">اكتب نص الرسالة لتظهر المعاينة هنا</p>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <SubmitButton className="btn-primary h-11 flex-1">
          <svg {...i} className="h-4 w-4"><path d="M20 6L9 17l-5-5" /></svg>
          {editing ? "حفظ التعديلات" : "إضافة القالب"}
        </SubmitButton>
        {editing && (
          <Link href="/messages/templates" className="btn-secondary h-11">إلغاء</Link>
        )}
      </div>
    </ActionForm>
  );
}

/** زر نسخ نص القالب */
export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard?.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`flex h-8 w-8 items-center justify-center rounded-md ring-1 ring-inset transition ${done ? "bg-emerald-50 text-emerald-600 ring-emerald-200" : "text-gray-400 ring-gray-200 hover:bg-gray-50 hover:text-gray-700"}`}
      aria-label="نسخ النص"
      title={done ? "تم النسخ" : "نسخ النص"}
    >
      {done ? (
        <svg {...i} className="h-3.5 w-3.5"><path d="M20 6L9 17l-5-5" /></svg>
      ) : (
        <svg {...i} className="h-3.5 w-3.5"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 012-2h10" /></svg>
      )}
    </button>
  );
}

/** يزيل ?saved من الرابط بعد عرض تأثير «تم الحفظ» حتى لا يتكرر عند إعادة التحميل */
export function ClearSavedParam() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("saved")) return;
    const t = setTimeout(() => {
      url.searchParams.delete("saved");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }, 2500);
    return () => clearTimeout(t);
  }, []);
  return null;
}
