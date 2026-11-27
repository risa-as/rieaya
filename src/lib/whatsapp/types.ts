/**
 * واجهة موحّدة لكل مزودي الواتساب.
 * أي مزود جديد يكفي أن ينفّذ هذه الواجهة ويُسجَّل في index.ts،
 * وباقي النظام (الجدولة، الحملات، الإرسال المباشر) لا يتغيّر.
 */

export type SendResult =
  | { ok: true; providerMessageId?: string }
  | { ok: false; error: string; retryable?: boolean };

export type ProviderStatus = {
  ok: boolean;
  state: string;
  details?: string;
};

export type DeliveryStatus = "SENT" | "DELIVERED" | "READ" | "FAILED";

export type WebhookEvent =
  | { type: "status"; providerMessageId: string; status: DeliveryStatus; error?: string }
  | { type: "incoming"; phone: string; text: string };

export interface WhatsAppProvider {
  /** المعرّف الداخلي للمزود */
  readonly name: string;
  /** اسم للعرض في الواجهة */
  readonly label: string;
  /** هل المزود رسمي (معتمد من Meta)؟ */
  readonly official: boolean;

  isConfigured(): boolean;
  /** to: رقم دولي بدون + مثل 9647701234567 */
  sendText(to: string, body: string): Promise<SendResult>;
  getStatus(): Promise<ProviderStatus>;
  /** تحويل إشعار الـ webhook القادم من المزود إلى أحداث موحّدة */
  parseWebhook?(payload: unknown): WebhookEvent[];
}

/** مساعد لطلبات HTTP مع مهلة زمنية ورسائل خطأ واضحة */
export async function httpRequest(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<{ ok: boolean; status: number; data: unknown; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 20000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data, text };
  } finally {
    clearTimeout(timer);
  }
}

export function describeError(e: unknown): string {
  if (e instanceof Error) {
    if (e.name === "AbortError") return "انتهت مهلة الاتصال بالمزود";
    return e.message;
  }
  return String(e);
}
