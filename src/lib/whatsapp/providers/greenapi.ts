import { describeError, httpRequest, type DeliveryStatus, type WebhookEvent, type WhatsAppProvider } from "../types";

/**
 * Green API — بوابة غير رسمية (تربط رقمك بمسح QR).
 * التوثيق: https://green-api.com/en/docs/
 */
export class GreenApiProvider implements WhatsAppProvider {
  readonly name = "greenapi";
  readonly label = "Green API";
  readonly official = false;

  constructor(
    private cfg: { apiUrl: string; idInstance: string; apiToken: string },
  ) {}

  isConfigured() {
    return Boolean(this.cfg.idInstance && this.cfg.apiToken);
  }

  private url(method: string) {
    const base = (this.cfg.apiUrl || "https://api.green-api.com").replace(/\/+$/, "");
    return `${base}/waInstance${this.cfg.idInstance}/${method}/${this.cfg.apiToken}`;
  }

  async sendText(to: string, body: string) {
    try {
      const res = await httpRequest(this.url("sendMessage"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: `${to}@c.us`, message: body }),
      });
      const data = res.data as { idMessage?: string; message?: string } | null;
      if (res.ok && data?.idMessage) return { ok: true as const, providerMessageId: data.idMessage };
      return {
        ok: false as const,
        error: `Green API (${res.status}): ${data?.message || res.text || "خطأ غير معروف"}`,
        retryable: res.status === 429 || res.status >= 500,
      };
    } catch (e) {
      return { ok: false as const, error: describeError(e), retryable: true };
    }
  }

  async getStatus() {
    if (!this.isConfigured()) return { ok: false, state: "not_configured", details: "أدخل idInstance و apiTokenInstance" };
    try {
      const res = await httpRequest(this.url("getStateInstance"), { timeoutMs: 10000 });
      const data = res.data as { stateInstance?: string } | null;
      const state = data?.stateInstance ?? `HTTP ${res.status}`;
      const labels: Record<string, string> = {
        authorized: "متصل ✅",
        notAuthorized: "غير مربوط — امسح QR من لوحة Green API",
        blocked: "الرقم محظور",
        starting: "قيد التشغيل",
        yellowCard: "تحذير: تم إيقاف الإرسال مؤقتاً",
      };
      return { ok: state === "authorized", state, details: labels[state] ?? res.text };
    } catch (e) {
      return { ok: false, state: "error", details: describeError(e) };
    }
  }

  parseWebhook(payload: unknown): WebhookEvent[] {
    const p = payload as {
      typeWebhook?: string;
      idMessage?: string;
      status?: string;
      description?: string;
      senderData?: { chatId?: string; sender?: string };
      messageData?: {
        textMessageData?: { textMessage?: string };
        extendedTextMessageData?: { text?: string };
      };
    };
    if (p?.typeWebhook === "outgoingMessageStatus" && p.idMessage) {
      const map: Record<string, DeliveryStatus> = {
        sent: "SENT",
        delivered: "DELIVERED",
        read: "READ",
        failed: "FAILED",
        noAccount: "FAILED",
        notInGroup: "FAILED",
      };
      const status = map[p.status ?? ""];
      if (!status) return [];
      return [{ type: "status", providerMessageId: p.idMessage, status, error: p.status === "noAccount" ? "الرقم ليس لديه واتساب" : p.description }];
    }
    if (p?.typeWebhook === "incomingMessageReceived") {
      const chatId = p.senderData?.chatId ?? p.senderData?.sender ?? "";
      const text = p.messageData?.textMessageData?.textMessage ?? p.messageData?.extendedTextMessageData?.text ?? "";
      if (chatId.endsWith("@c.us")) return [{ type: "incoming", phone: chatId.replace("@c.us", ""), text }];
    }
    return [];
  }
}
