import type { CSSProperties, ReactNode } from "react";
import { colorOf } from "@/lib/disease-colors";

/**
 * بطاقة هوية المريض (وجه وخلف) بمقاس ID-1 حسب ISO/IEC 7810: 85.60 × 53.98 ملم — مطابق للبطاقة الوطنية العراقية.
 * كل المقاسات نسبية لعرض البطاقة (cqw) — فيصلح نفس المكوّن للطباعة وللمعاينة المصغّرة.
 * بلا hooks: يعمل في مكونات السيرفر والعميل.
 */

/** تحويل ملم من البطاقة إلى وحدة نسبية لعرضها */
const mm = (n: number) => `${(n * 100) / 85.6}cqw`;

export type CardBranding = {
  pharmacyName: string;
  pharmacyPhone?: string;
  pharmacyAddress?: string;
  pharmacyHours?: string;
  logoUrl?: string | null;
  showDiseases?: boolean;
  backNote?: string;
};

export type CardPatient = {
  name: string;
  cardNumber: string;
  gender?: string | null;
  age?: number | null;
  photoUrl?: string | null;
  diseases: { name: string; color?: string }[];
  issuedAt?: string;
};

const shell = "relative isolate w-full overflow-hidden bg-white text-gray-900 [container-type:inline-size] print:shadow-none";
// انحناء الزوايا حسب معيار ISO/IEC 7810 لبطاقات ID-1 (مثل البطاقة الوطنية): 3.18 ملم.
// بالنسبة المئوية لأبعاد البطاقة نفسها (أفقي/عمودي) حتى يبقى صحيحاً بأي حجم.
export const CARD_RADIUS = `${((3.18 / 85.6) * 100).toFixed(2)}% / ${((3.18 / 53.98) * 100).toFixed(2)}%`;
const shellStyle: CSSProperties = { aspectRatio: "85.6 / 53.98", borderRadius: CARD_RADIUS, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" };

/* ======================= الوجه ======================= */

export function IdCardFront({ brand, patient, qr }: { brand: CardBranding; patient: CardPatient; qr: ReactNode }) {
  const [prefix, digits] = splitNumber(patient.cardNumber);
  const meta = [patient.gender, patient.age ? `${patient.age} سنة` : null].filter(Boolean).join(" · ");

  return (
    <div className={shell} style={shellStyle}>
      <Decor />

      {/* الرأس */}
      <div className="flex items-center justify-between" style={{ height: mm(10.5), paddingInline: mm(4), paddingTop: mm(1) }}>
        <div className="flex min-w-0 items-center" style={{ gap: mm(1.8) }}>
          <Logo url={brand.logoUrl} size={6.4} />
          <span className="truncate font-extrabold text-brand-800" style={{ fontSize: mm(3.3) }}>
            {brand.pharmacyName}
          </span>
        </div>
        <span
          className="shrink-0 font-bold text-brand-700 ring-1 ring-inset ring-brand-200"
          style={{ fontSize: mm(2), paddingInline: mm(1.8), paddingBlock: mm(0.6), borderRadius: mm(1.2), background: "rgb(236 253 248 / .8)" }}
        >
          هوية مريض مزمن
        </span>
      </div>
      <div className="bg-gradient-to-l from-brand-600 via-brand-500 to-brand-200" style={{ height: mm(0.6), marginInline: mm(4) }} />

      {/* الجسم */}
      <div className="flex" style={{ gap: mm(3.5), padding: `${mm(3.2)} ${mm(4)} 0` }}>
        <div className="flex min-w-0 flex-1 flex-col" style={{ height: mm(31) }}>
          <div className="flex items-start" style={{ gap: mm(2.6) }}>
            <Photo url={patient.photoUrl} name={patient.name} />
            <div className="min-w-0 flex-1" style={{ paddingTop: mm(0.4) }}>
              <p className="text-gray-400" style={{ fontSize: mm(1.9) }}>الاسم</p>
              <p className={`font-extrabold leading-tight ${patient.name ? "" : "text-gray-300"}`} style={{ fontSize: mm(3.5), marginTop: mm(0.3) }}>
                {patient.name || "اسم المريض"}
              </p>
              {meta && <p className="text-gray-500" style={{ fontSize: mm(2.1), marginTop: mm(0.6) }}>{meta}</p>}
              {brand.showDiseases && patient.diseases.length > 0 && (
                <div className="flex flex-wrap" style={{ gap: mm(0.8), marginTop: mm(1.2) }}>
                  {patient.diseases.slice(0, 4).map((d) => (
                    <span
                      key={d.name}
                      className={`inline-flex items-center font-bold ring-1 ring-inset ${colorOf(d.color).soft}`}
                      style={{ fontSize: mm(1.8), paddingInline: mm(1.2), paddingBlock: mm(0.25), borderRadius: mm(0.8) }}
                    >
                      {d.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* رقم الهوية: لوحة بنفس أسلوب إطار الصورة والـ QR */}
          <div className="mt-auto flex">
            <div
              className="flex items-stretch overflow-hidden bg-white ring-1 ring-inset ring-gray-200"
              style={{ height: mm(8.6), borderRadius: mm(1.6) }}
            >
              <span
                className="flex flex-col justify-center border-l border-gray-200 bg-brand-50/70 font-bold leading-tight text-brand-700"
                style={{ paddingInline: mm(2), fontSize: mm(1.75) }}
              >
                رقم
                <br />
                الهوية
              </span>
              <span className="flex items-center font-extrabold text-brand-800" dir="ltr" style={{ paddingInline: mm(2.4), gap: mm(1) }}>
                <span className="text-gray-400" style={{ fontSize: mm(2.4), letterSpacing: mm(0.15) }}>{prefix}</span>
                <span className="text-gray-300" style={{ fontSize: mm(2.4) }}>·</span>
                <span className="tabular-nums" style={{ fontSize: mm(4.6), letterSpacing: mm(0.45) }}>{digits}</span>
              </span>
            </div>
          </div>
        </div>

        {/* QR */}
        <div className="flex shrink-0 flex-col items-center" style={{ width: mm(23) }}>
          <div className="bg-white ring-1 ring-gray-200" style={{ padding: mm(1), borderRadius: mm(1.6), width: mm(23), height: mm(23) }}>
            {qr}
          </div>
          <span className="font-semibold text-gray-500" style={{ fontSize: mm(1.8), marginTop: mm(1) }}>يُمسح في الصيدلية</span>
        </div>
      </div>

      {/* الشريط السفلي */}
      <div
        className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-brand-50/80 text-brand-900"
        style={{ height: mm(5.4), paddingInline: mm(4), fontSize: mm(1.9) }}
      >
        <span className="flex items-center font-bold" style={{ gap: mm(0.8) }} dir="ltr">
          {brand.pharmacyPhone ? (
            <>
              <PhoneIcon />
              {brand.pharmacyPhone}
            </>
          ) : (
            " "
          )}
        </span>
        {patient.issuedAt && <span className="text-brand-700">تاريخ الإصدار {patient.issuedAt}</span>}
      </div>
    </div>
  );
}

/* ======================= الخلف ======================= */

export function IdCardBack({ brand }: { brand: CardBranding }) {
  const notes = (brand.backNote ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 4);
  return (
    <div className={shell} style={shellStyle}>
      <Decor back />

      <div className="flex h-full flex-col" style={{ padding: `${mm(4)} ${mm(4)} ${mm(3.2)}` }}>
        <div className="flex items-center" style={{ gap: mm(1.6) }}>
          <span className="rounded-full bg-brand-600" style={{ width: mm(1.2), height: mm(4) }} />
          <span className="font-extrabold text-brand-800" style={{ fontSize: mm(2.8) }}>إرشادات لحامل البطاقة</span>
        </div>

        <ul className="flex flex-col" style={{ gap: mm(1.4), marginTop: mm(2.6) }}>
          {notes.map((n) => (
            <li key={n} className="flex items-start text-gray-700" style={{ gap: mm(1.4), fontSize: mm(2.15), lineHeight: 1.45 }}>
              <span className="flex shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700" style={{ width: mm(3), height: mm(3), marginTop: mm(0.2) }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: mm(1.9), height: mm(1.9) }} aria-hidden>
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </span>
              {n}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-end justify-between" style={{ gap: mm(3) }}>
          <div className="min-w-0 space-y-[0.4em] text-gray-600" style={{ fontSize: mm(1.95) }}>
            <p className="font-extrabold text-gray-900" style={{ fontSize: mm(2.4) }}>{brand.pharmacyName}</p>
            {brand.pharmacyAddress && <InfoLine icon="pin">{brand.pharmacyAddress}</InfoLine>}
            {brand.pharmacyHours && <InfoLine icon="clock">{brand.pharmacyHours}</InfoLine>}
            {brand.pharmacyPhone && (
              <InfoLine icon="phone">
                <span dir="ltr">{brand.pharmacyPhone}</span>
              </InfoLine>
            )}
          </div>
          <div
            className="flex shrink-0 items-center justify-center border border-dashed border-gray-300 bg-white/70 text-center font-semibold text-gray-400"
            style={{ width: mm(21), height: mm(15), borderRadius: mm(1.6), fontSize: mm(1.8) }}
          >
            ختم وتوقيع
            <br />
            الصيدلية
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================= أجزاء ======================= */

function splitNumber(n: string): [string, string] {
  const m = n.match(/^([A-Za-z]+)-?(.*)$/);
  return m ? [m[1], m[2]] : ["", n];
}

/** زخرفة خفيفة (حبر قليل): شبكة نقاط ودائرتان باهتتان */
function Decor({ back = false }: { back?: boolean }) {
  return (
    <>
      <div
        className="absolute inset-0 -z-10 opacity-[0.5]"
        style={{
          backgroundImage: "radial-gradient(circle, rgb(13 148 136 / .14) 1px, transparent 1.3px)",
          backgroundSize: `${mm(2.2)} ${mm(2.2)}`,
          maskImage: back ? "linear-gradient(to bottom left, black, transparent 55%)" : "linear-gradient(to top right, black, transparent 45%)",
          WebkitMaskImage: back ? "linear-gradient(to bottom left, black, transparent 55%)" : "linear-gradient(to top right, black, transparent 45%)",
        }}
      />
    </>
  );
}

function Logo({ url, size }: { url?: string | null; size: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="shrink-0 object-contain" style={{ width: mm(size), height: mm(size) }} />;
  }
  return (
    <span className="flex shrink-0 items-center justify-center bg-brand-600 text-white" style={{ width: mm(size), height: mm(size), borderRadius: mm(1.4) }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden style={{ width: mm(size * 0.6), height: mm(size * 0.6) }}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    </span>
  );
}

function Photo({ url, name }: { url?: string | null; name: string }) {
  const style = { width: mm(13), height: mm(15.5), borderRadius: mm(1.6) };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="shrink-0 object-cover ring-1 ring-gray-200" style={style} />;
  }
  return (
    <span className="flex shrink-0 items-center justify-center bg-brand-50 font-extrabold text-brand-700 ring-1 ring-inset ring-brand-100" style={{ ...style, fontSize: mm(4) }}>
      {name.trim().slice(0, 2) || "؟"}
    </span>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ width: mm(2.2), height: mm(2.2) }}>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />
    </svg>
  );
}

function InfoLine({ icon, children }: { icon: "pin" | "clock" | "phone"; children: ReactNode }) {
  const paths = {
    pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />,
  };
  return (
    <p className="flex items-start" style={{ gap: mm(1) }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-600" aria-hidden style={{ width: mm(2.4), height: mm(2.4), marginTop: mm(0.1) }}>
        {paths[icon]}
      </svg>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** نمط QR زخرفي للمعاينة (قبل الحفظ) */
export function FakeQr() {
  const bits = "111111101011101111111100000101101010000011011101001110101110110111010111001011101101110101010010111011000001010110100000111111101010101111111000000001101100000000110110111001011101110001011010010111101010111000101100110101101001001110110000000101101010101011111110010101000101000001001110111011101110100110101011011101011011011101010000010011010101011111110101110110111";
  const n = 21;
  return (
    <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
      {bits.slice(0, n * n).padEnd(n * n, "0").split("").map((b, k) => (
        <span key={k} className={b === "1" ? "bg-gray-800" : ""} />
      ))}
    </div>
  );
}
