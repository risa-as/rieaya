/** ألوان الأمراض — الأصناف مكتوبة كاملة حتى يلتقطها Tailwind */
export const DISEASE_COLORS = {
  teal: { dot: "bg-teal-500", soft: "bg-teal-50 text-teal-800 ring-teal-200", solid: "bg-teal-600" },
  sky: { dot: "bg-sky-500", soft: "bg-sky-50 text-sky-800 ring-sky-200", solid: "bg-sky-600" },
  rose: { dot: "bg-rose-500", soft: "bg-rose-50 text-rose-800 ring-rose-200", solid: "bg-rose-600" },
  red: { dot: "bg-red-500", soft: "bg-red-50 text-red-800 ring-red-200", solid: "bg-red-600" },
  violet: { dot: "bg-violet-500", soft: "bg-violet-50 text-violet-800 ring-violet-200", solid: "bg-violet-600" },
  indigo: { dot: "bg-indigo-500", soft: "bg-indigo-50 text-indigo-800 ring-indigo-200", solid: "bg-indigo-600" },
  amber: { dot: "bg-amber-500", soft: "bg-amber-50 text-amber-800 ring-amber-200", solid: "bg-amber-500" },
  orange: { dot: "bg-orange-500", soft: "bg-orange-50 text-orange-800 ring-orange-200", solid: "bg-orange-600" },
  lime: { dot: "bg-lime-500", soft: "bg-lime-50 text-lime-800 ring-lime-200", solid: "bg-lime-600" },
  pink: { dot: "bg-pink-500", soft: "bg-pink-50 text-pink-800 ring-pink-200", solid: "bg-pink-600" },
  slate: { dot: "bg-slate-400", soft: "bg-slate-100 text-slate-700 ring-slate-200", solid: "bg-slate-500" },
} as const;

export type DiseaseColor = keyof typeof DISEASE_COLORS;
export const COLOR_KEYS = Object.keys(DISEASE_COLORS) as DiseaseColor[];

export function colorOf(c: string | null | undefined) {
  return DISEASE_COLORS[(c as DiseaseColor) in DISEASE_COLORS ? (c as DiseaseColor) : "slate"];
}
