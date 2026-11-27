/**
 * تحويل أخطاء مزودي الواتساب (نصوص تقنية أو JSON) إلى رسائل واضحة للصيدلاني.
 * يُستخدم عند العرض فقط؛ النص الأصلي يبقى محفوظاً للرجوع إليه.
 */
export type ErrorKind = "quota" | "auth" | "notLinked" | "noWhatsapp" | "optOut" | "dailyLimit" | "rateLimit" | "network" | "cancelled" | "generic";

export type ExplainedError = {
  kind: ErrorKind;
  title: string;
  detail: string;
  /** ما الذي يمكن فعله */
  fix?: string;
  action?: { label: string; href: string; external?: boolean };
  /** النص التقني الأصلي (يُعرض مطوياً) */
  technical: string;
  /** يمكن إعادة المحاولة لاحقاً بدون تغيير شيء */
  retryable: boolean;
};

const has = (s: string, ...words: string[]) => words.some((w) => s.toLowerCase().includes(w.toLowerCase()));

export function explainError(raw: string | null | undefined): ExplainedError {
  const technical = (raw ?? "").trim();
  const s = technical;

  // حدود الخطة المجانية في Green API (تسمح بالمراسلة مع 3 أرقام فقط)
  if (has(s, "QUOTE_ALLOWED", "QUOTE_EXCEEDED", "quota has been exceeded", "Green API (466)")) {
    return {
      kind: "quota",
      title: "الرقم خارج حدود الخطة المجانية",
      detail: "خطة Green API المجانية تسمح بالمراسلة مع 3 أرقام فقط، وهذا الرقم ليس منها، لذلك رُفضت الرسالة.",
      fix: "رقِّ الخطة إلى خطة الأعمال لمراسلة كل المرضى، أو أرسل هذه الرسالة يدوياً من «رسائل اليوم».",
      action: { label: "ترقية الخطة في Green API", href: "https://console.green-api.com", external: true },
      technical,
      retryable: false,
    };
  }
  if (has(s, "notAuthorized", "not authorized", "instance is not authorized", "yellowCard", "blocked")) {
    return {
      kind: "notLinked",
      title: "رقم الواتساب غير مربوط بالمزود",
      detail: "انفصل رقم الصيدلية عن Green API (أو لم يُمسح رمز QR بعد)، فلا يمكن الإرسال.",
      fix: "افتح لوحة Green API وامسح رمز QR من واتساب الموبايل، ثم أعد الإرسال.",
      action: { label: "فتح لوحة Green API", href: "https://console.green-api.com", external: true },
      technical,
      retryable: true,
    };
  }
  if (has(s, "(401)", "(403)", "Unauthorized", "Forbidden", "invalid token", "apiTokenInstance")) {
    return {
      kind: "auth",
      title: "بيانات مزود الواتساب غير صحيحة",
      detail: "رفض المزود الطلب لأن رمز الدخول أو رقم الـ Instance غير صحيح.",
      fix: "راجع بيانات المزود في الإعدادات ثم استخدم «فحص الحالة».",
      action: { label: "إعدادات الواتساب", href: "/settings#whatsapp" },
      technical,
      retryable: false,
    };
  }
  if (has(s, "noAccount", "ليس لديه واتساب", "not on whatsapp", "invalid wid")) {
    return {
      kind: "noWhatsapp",
      title: "الرقم لا يملك حساب واتساب",
      detail: "رقم هاتف المريض غير مسجّل في واتساب، أو مكتوب بشكل خاطئ.",
      fix: "تأكد من الرقم مع المريض وعدّله من صفحة تعديل بياناته.",
      technical,
      retryable: false,
    };
  }
  if (has(s, "ألغى الاشتراك", "طلب إيقاف", "أوقف الرسائل")) {
    return { kind: "optOut", title: "المريض أوقف الرسائل", detail: "طلب المريض عدم استقبال رسائل، فلم تُرسل احتراماً لطلبه.", technical, retryable: false };
  }
  if (has(s, "الحد اليومي")) {
    return {
      kind: "dailyLimit",
      title: "تم الوصول للحد اليومي",
      detail: "أُرسل العدد الأقصى من الرسائل لهذا اليوم لحماية الرقم من الحظر.",
      fix: "ستُرسل الرسائل المتبقية غداً، أو ارفع الحد من الإعدادات.",
      action: { label: "حماية الرقم", href: "/settings#safety" },
      technical,
      retryable: true,
    };
  }
  if (has(s, "(429)", "too many requests", "rate limit")) {
    return { kind: "rateLimit", title: "طلبات كثيرة في وقت قصير", detail: "طلب المزود التمهل قليلاً قبل الإرسال مجدداً.", fix: "أعد المحاولة بعد دقائق.", technical, retryable: true };
  }
  if (has(s, "fetch failed", "ETIMEDOUT", "ECONNRESET", "ENOTFOUND", "network", "timeout", "(500)", "(502)", "(503)", "(504)")) {
    return { kind: "network", title: "تعذّر الاتصال بمزود الواتساب", detail: "مشكلة مؤقتة في الاتصال بالإنترنت أو بخادم المزود.", fix: "أعد الإرسال بعد قليل.", technical, retryable: true };
  }
  if (has(s, "ألغيت", "cancel")) {
    return { kind: "cancelled", title: "أُلغيت الرسالة", detail: s || "أُلغيت قبل إرسالها.", technical, retryable: false };
  }
  return {
    kind: "generic",
    title: "تعذّر إرسال الرسالة",
    detail: "رفض المزود الرسالة لسبب غير معروف.",
    fix: "أعد المحاولة، وإذا تكرر الخطأ راجع إعدادات المزود.",
    technical,
    retryable: true,
  };
}

/** نص قصير واحد (للتنبيهات السريعة والتلميحات) */
export function errorSummary(raw: string | null | undefined): string {
  const e = explainError(raw);
  return e.fix ? `${e.title}. ${e.detail} ${e.fix}` : `${e.title}. ${e.detail}`;
}
