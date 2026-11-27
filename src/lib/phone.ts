/**
 * يحوّل رقم الهاتف إلى الصيغة الدولية بدون + (مثل 9647701234567).
 * يقبل: 07701234567 / 7701234567 / +964 770 123 4567 / 009647701234567
 */
export function normalizePhone(
  input: string | null | undefined,
  countryCode = process.env.DEFAULT_COUNTRY_CODE || "964",
): string | null {
  if (!input) return null;
  // تحويل الأرقام العربية/الفارسية إلى إنجليزية
  let digits = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");

  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith(countryCode)) {
    // already international
  } else if (digits.startsWith("0")) digits = countryCode + digits.slice(1);
  else if (digits.length <= 10) digits = countryCode + digits;

  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

/** عرض الرقم بشكل مقروء: +964 770 123 4567 */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return "+" + phone;
}

/** رابط واتساب للإرسال اليدوي (يفتح التطبيق أو واتساب ويب والرسالة جاهزة) */
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
