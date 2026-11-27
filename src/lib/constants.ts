export const MED_FORMS = ["حبوب", "كبسول", "إبرة", "شراب", "بخاخ", "قطرة", "مرهم", "أنسولين قلم", "أخرى"];

export const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  QUEUED: { label: "في الانتظار", className: "bg-amber-100 text-amber-800" },
  SENDING: { label: "جارٍ الإرسال", className: "bg-blue-100 text-blue-800" },
  SENT: { label: "أُرسلت", className: "bg-sky-100 text-sky-800" },
  DELIVERED: { label: "وصلت", className: "bg-emerald-100 text-emerald-800" },
  READ: { label: "قُرئت", className: "bg-green-200 text-green-900" },
  FAILED: { label: "فشلت", className: "bg-red-100 text-red-800" },
  CANCELLED: { label: "ملغاة", className: "bg-gray-200 text-gray-700" },
  MANUAL: { label: "يدوي", className: "bg-violet-100 text-violet-800" },
};

export const SOURCE_LABELS: Record<string, string> = {
  CAMPAIGN: "حملة جماعية",
  SCHEDULE: "مجدولة",
  REMINDER: "تذكير استلام",
  DIRECT: "مباشرة",
  TEST: "تجربة",
};

export const REPEAT_LABELS: Record<string, string> = {
  NONE: "مرة واحدة",
  DAILY: "يومياً",
  WEEKLY: "أسبوعياً",
  MONTHLY: "شهرياً",
};

export const CAMPAIGN_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  SCHEDULED: { label: "مجدولة", className: "bg-amber-100 text-amber-800" },
  RUNNING: { label: "قيد الإرسال", className: "bg-blue-100 text-blue-800" },
  COMPLETED: { label: "اكتملت", className: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "ملغاة", className: "bg-gray-200 text-gray-700" },
};
