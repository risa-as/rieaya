export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Baghdad";

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

/** الساعة الحالية (0-23) حسب توقيت الصيدلية */
export function localHour(date = new Date()): number {
  const h = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return Number(h);
}

/** بداية اليوم الحالي حسب توقيت الصيدلية (كـ Date بتوقيت UTC) */
export function startOfLocalDay(date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offsetMs = asUtc - Math.floor(date.getTime() / 1000) * 1000;
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day")) - offsetMs);
}

export function endOfLocalDay(date = new Date()): Date {
  return new Date(startOfLocalDay(date).getTime() + 24 * 60 * 60 * 1000);
}

/** عدد الأيام المتبقية حتى التاريخ (سالب = مضى) */
export function daysUntil(date: Date): number {
  return Math.ceil((date.getTime() - Date.now()) / 86400000);
}

export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86400000);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

/** تاريخ اليوم بصيغة طويلة: «الأربعاء، 26 نوفمبر» */
export function formatLongToday(date = new Date()): string {
  return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
    timeZone: APP_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

/** تحية حسب وقت اليوم */
export function greeting(date = new Date()): string {
  const h = localHour(date);
  return h < 12 ? "صباح الخير" : h < 18 ? "نهارك سعيد" : "مساء الخير";
}

/** العمر من سنة الميلاد */
export function ageFromBirthYear(year: number | null | undefined, now = new Date()): number | null {
  if (!year) return null;
  const age = now.getFullYear() - year;
  return age > 0 && age < 130 ? age : null;
}

/** صياغة عدد الأيام بالعربية: يوم، يومان، 3 أيام، 11 يوماً */
export function daysText(n: number): string {
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومان";
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوماً`;
}

/** الساعة والدقيقة حسب توقيت الصيدلية: «10:42 ص» */
export function formatTime(date: Date | string): string {
  return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: APP_TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

/** هل التاريخ ضمن اليوم الحالي حسب توقيت الصيدلية؟ */
export function isLocalToday(date: Date): boolean {
  const start = startOfLocalDay();
  return date >= start && date < endOfLocalDay();
}

/** هل حدث خلال آخر عدد من الثواني؟ (لتشغيل تأثير «تم» مرة واحدة بعد العملية) */
export function isRecent(date: Date, seconds = 45): boolean {
  return Date.now() - date.getTime() < seconds * 1000;
}

/** أجزاء التاريخ لعرضه ككتلة تقويم: اليوم، الشهر، اسم اليوم */
export function dateParts(date: Date | string): { day: string; month: string; weekday: string } {
  const d = new Date(date);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: APP_TIMEZONE, ...o }).format(d);
  return { day: f({ day: "numeric" }), month: f({ month: "short" }), weekday: f({ weekday: "long" }) };
}

/** وصف نسبي قصير: «اليوم»، «أمس»، «قبل 5 أيام»، «غداً»، «بعد 3 أيام» */
export function relativeDay(date: Date | string): string {
  const start = startOfLocalDay().getTime();
  const diff = Math.floor((startOfLocalDay(new Date(date)).getTime() - start) / 86400000);
  if (diff === 0) return "اليوم";
  if (diff === -1) return "أمس";
  if (diff === 1) return "غداً";
  return diff < 0 ? `قبل ${daysText(-diff)}` : `بعد ${daysText(diff)}`;
}
