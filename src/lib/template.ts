import { formatDate } from "./format";

export type TemplateContext = {
  patient?: {
    fullName: string;
    cardNumber: string;
    lastDispensedAt?: Date | null;
    refillIntervalDays?: number;
    nextRefillAt?: Date | null;
    medications?: { medication: { tradeName: string } }[];
  } | null;
  pharmacyName?: string;
  pharmacyPhone?: string;
};

/** المتغيرات المتاحة داخل الرسائل */
export const TEMPLATE_VARIABLES = [
  { key: "{الاسم}", label: "اسم المريض" },
  { key: "{الاسم_الأول}", label: "الاسم الأول" },
  { key: "{الرقم}", label: "رقم الهوية" },
  { key: "{موعد_الاستلام}", label: "موعد الاستلام القادم" },
  { key: "{الأدوية}", label: "أسماء الأدوية" },
  { key: "{الصيدلية}", label: "اسم الصيدلية" },
  { key: "{هاتف_الصيدلية}", label: "هاتف الصيدلية" },
];

export function nextRefillDate(p: { lastDispensedAt?: Date | null; refillIntervalDays?: number; nextRefillAt?: Date | null }) {
  if (!p.lastDispensedAt) return null;
  if (p.nextRefillAt) return p.nextRefillAt;
  return new Date(p.lastDispensedAt.getTime() + (p.refillIntervalDays ?? 30) * 86400000);
}

export function renderTemplate(body: string, ctx: TemplateContext): string {
  const p = ctx.patient;
  const refill = p ? nextRefillDate(p) : null;
  const values: Record<string, string> = {
    "{الاسم}": p?.fullName ?? "",
    "{الاسم_الأول}": p?.fullName.split(/\s+/)[0] ?? "",
    "{الرقم}": p?.cardNumber ?? "",
    "{موعد_الاستلام}": refill ? formatDate(refill) : "",
    "{الأدوية}": p?.medications?.map((m) => m.medication.tradeName).join("، ") ?? "",
    "{الصيدلية}": ctx.pharmacyName ?? "",
    "{هاتف_الصيدلية}": ctx.pharmacyPhone ?? "",
  };
  return Object.entries(values).reduce((text, [k, v]) => text.split(k).join(v), body).trim();
}

/** يستبدل المتغيرات بقيم جاهزة (للمعاينة بمثال مريض) */
export function fillSample(body: string, sample: Record<string, string>) {
  return Object.entries(sample).reduce((t, [k, v]) => t.split(k).join(v), body);
}
