"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { quickAddDisease } from "@/app/actions/diseases";
import { colorOf } from "@/lib/disease-colors";
import { Spinner } from "./spinner";

type Option = { name: string; color: string };

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/**
 * اختيار الأمراض المزمنة: شرائح ملوّنة + إضافة مرض جديد مباشرة من النموذج.
 * القيم تُرسل كحقول name="diseases" (نفس الشكل السابق).
 */
export function DiseasePicker({ options, defaultSelected = [] }: { options: Option[]; defaultSelected?: string[] }) {
  // أمراض مسجّلة عند المريض لكنها مخفية من القائمة تبقى ظاهرة ومحددة
  const [list, setList] = useState<Option[]>(() => [
    ...options,
    ...defaultSelected.filter((n) => !options.some((o) => o.name === n)).map((name) => ({ name, color: "slate" })),
  ]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(defaultSelected));
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // إشعار النموذج بالتغيير (لتحديث معاينة الهوية حتى عند الإضافة السريعة)
  useEffect(() => {
    root.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [selected]);

  const toggle = (name: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(name)) n.delete(name);
      else n.add(name);
      return n;
    });

  const openAdd = () => {
    setAdding(true);
    setError(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const submit = () => {
    const name = draft.trim();
    if (!name) return;
    start(async () => {
      const res = await quickAddDisease(name);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setList((l) => (l.some((o) => o.name === res.name) ? l : [...l, { name: res.name, color: res.color }]));
      setSelected((s) => new Set(s).add(res.name));
      setDraft("");
      setError(null);
      setAdding(false);
    });
  };

  return (
    <div ref={root} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-500">اختر مرضاً أو أكثر</span>
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-bold transition ${selected.size ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-400"}`}
        >
          {selected.size ? `${selected.size} محدد` : "لا شيء محدد"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {list.map((o) => {
          const c = colorOf(o.color);
          const on = selected.has(o.name);
          return (
            <label
              key={o.name}
              className={`group relative flex h-10 cursor-pointer select-none items-center gap-2 rounded-lg px-3 text-sm font-bold ring-1 ring-inset transition active:scale-[0.97] ${
                on ? `${c.soft} shadow-sm` : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50 hover:ring-gray-300"
              }`}
            >
              <input type="checkbox" name="diseases" value={o.name} checked={on} onChange={() => toggle(o.name)} className="peer sr-only" />
              <span
                className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] transition ${
                  on ? `${c.solid} text-white` : "bg-white ring-1 ring-inset ring-gray-300 group-hover:ring-gray-400"
                }`}
              >
                {on ? (
                  <svg {...i} className="h-3 w-3"><path d="M20 6L9 17l-5-5" /></svg>
                ) : (
                  <span className={`h-1.5 w-1.5 rounded-full ${c.dot} opacity-70`} />
                )}
              </span>
              {o.name}
              <span className="pointer-events-none absolute inset-0 rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400" />
            </label>
          );
        })}

        {/* إضافة مرض جديد */}
        {adding ? (
          <div className="flex h-10 items-center gap-1 rounded-lg bg-white p-1 ring-2 ring-inset ring-brand-500">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                } else if (e.key === "Escape") {
                  setAdding(false);
                  setDraft("");
                }
              }}
              maxLength={40}
              disabled={pending}
              placeholder="اسم المرض"
              aria-label="اسم المرض الجديد"
              className="h-full w-36 bg-transparent px-2 text-sm font-semibold outline-none"
            />
            <button
              type="button"
              onClick={submit}
              disabled={pending || draft.trim().length < 2}
              className={`flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 ${pending ? "cursor-wait" : "disabled:opacity-40"}`}
            >
              {pending ? (
                <>
                  <Spinner className="h-3.5 w-3.5" />
                  جارٍ الإضافة
                </>
              ) : (
                "إضافة"
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setDraft("");
                setError(null);
              }}
              aria-label="إلغاء"
              className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <svg {...i} className="h-3.5 w-3.5"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAdd}
            className="flex h-10 items-center gap-1.5 rounded-lg border-2 border-dashed border-gray-300 px-3 text-sm font-bold text-gray-500 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
          >
            <svg {...i} className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
            مرض آخر
          </button>
        )}
      </div>

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      {adding && !error && <p className="text-xs text-gray-400">سيُضاف المرض للقائمة ويصبح متاحاً لكل المرضى. اضغط Enter للإضافة أو Esc للإلغاء.</p>}
    </div>
  );
}
