"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ageFromBirthYear } from "@/lib/format";
import { CARD_RADIUS, FakeQr, IdCardFront, type CardBranding } from "./id-card";

type State = { name: string; gender: string; birthYear: number | null; phone: string; diseases: string[]; photo: string | null; optIn: boolean };

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/**
 * معاينة حيّة لهوية المريض — تقرأ قيم النموذج المحيط بها مباشرة.
 */
export function CardPreview({
  brand,
  diseaseColors,
  issuedAt,
  cardNumber,
  predicted,
  initialPhoto,
  children,
}: {
  brand: CardBranding;
  diseaseColors: Record<string, string>;
  issuedAt: string;
  cardNumber: string;
  /** الرقم متوقع (مريض جديد) وليس نهائياً */
  predicted: boolean;
  initialPhoto?: string | null;
  children?: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<State>({ name: "", gender: "", birthYear: null, phone: "", diseases: [], photo: initialPhoto ?? null, optIn: true });

  useEffect(() => {
    const form = anchor.current?.closest("form");
    if (!form) return;
    let url: string | null = null;
    let lastFile: File | null = null;

    const read = () => {
      const fd = new FormData(form);
      const file = fd.get("photo");
      let photo = initialPhoto ?? null;
      if (file instanceof File && file.size > 0) {
        if (file !== lastFile) {
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(file);
          lastFile = file;
        }
        photo = url;
      }
      setS({
        name: String(fd.get("fullName") ?? "").trim(),
        gender: String(fd.get("gender") ?? ""),
        birthYear: Number(fd.get("birthYear")) || null,
        phone: String(fd.get("phone") ?? "").trim(),
        diseases: fd.getAll("diseases").map(String),
        photo,
        optIn: fd.get("whatsappOptIn") === "on",
      });
    };

    read();
    const onAny = () => setTimeout(read, 0);
    form.addEventListener("input", onAny);
    form.addEventListener("change", onAny);
    form.addEventListener("click", onAny);
    return () => {
      form.removeEventListener("input", onAny);
      form.removeEventListener("change", onAny);
      form.removeEventListener("click", onAny);
      if (url) URL.revokeObjectURL(url);
    };
  }, [initialPhoto]);

  const checks = [
    { ok: s.name.length >= 3, label: "اسم المريض", required: true },
    { ok: Boolean(s.gender), label: "الجنس", required: true },
    { ok: s.phone.length >= 7, label: "رقم هاتف عليه واتساب" },
    { ok: s.diseases.length > 0, label: "مرض مزمن واحد على الأقل" },
    { ok: Boolean(s.photo), label: "صورة المريض" },
  ];
  const done = checks.filter((c) => c.ok).length;

  return (
    <div ref={anchor} className="space-y-4">
      {/* البطاقة */}
      <div className="rounded-2xl bg-gradient-to-br from-gray-100 to-gray-50 p-4 ring-1 ring-gray-200">
        <div className="mb-3 flex items-center justify-between text-xs font-bold text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
            </span>
            معاينة الهوية
          </span>
          <span>تتحدّث أثناء الكتابة</span>
        </div>

        <div className="overflow-hidden shadow-lg ring-1 ring-black/5" style={{ borderRadius: CARD_RADIUS }}>
          <IdCardFront
            brand={brand}
            qr={<FakeQr />}
            patient={{
              name: s.name,
              cardNumber,
              gender: s.gender || null,
              age: ageFromBirthYear(s.birthYear),
              photoUrl: s.photo,
              diseases: s.diseases.map((name) => ({ name, color: diseaseColors[name] })),
              issuedAt,
            }}
          />
        </div>

        {predicted && <p className="mt-2.5 text-center text-[11px] text-gray-500">الرقم يُحجز نهائياً عند الحفظ</p>}
      </div>

      {/* اكتمال البيانات */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-extrabold text-gray-900">اكتمال البيانات</span>
          <span className="text-xs font-bold text-gray-500">
            {done}/{checks.length}
          </span>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${(done / checks.length) * 100}%` }} />
        </div>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-xs">
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition ${
                  c.ok ? "bg-brand-500 text-white" : "ring-1 ring-inset ring-gray-300"
                }`}
              >
                {c.ok && <svg {...i} className="h-2.5 w-2.5"><path d="M20 6L9 17l-5-5" /></svg>}
              </span>
              <span className={c.ok ? "font-semibold text-gray-700" : "text-gray-500"}>{c.label}</span>
              {c.required && !c.ok && <span className="ms-auto text-[10px] font-bold text-red-500">مطلوب</span>}
            </li>
          ))}
        </ul>
        {!s.optIn && <p className="mt-3 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">لن تصل لهذا المريض أي رسائل واتساب.</p>}
      </div>

      {children}
    </div>
  );
}
