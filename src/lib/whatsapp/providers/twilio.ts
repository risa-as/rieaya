import { describeError, httpRequest, type DeliveryStatus, type WebhookEvent, type WhatsAppProvider } from "../types";

/**
 * Twilio WhatsApp — مزود رسمي (BSP).
 * ملاحظة: نفس قيود Meta (نافذة 24 ساعة والقوالب) تنطبق هنا.
 */
export class TwilioProvider implements WhatsAppProvider {
  readonly name = "twilio";
  readonly label = "Twilio";
  readonly official = true;

  constructor(private cfg: { accountSid: string; authToken: string; from: string }) {}

  isConfigured() {
    return Boolean(this.cfg.accountSid && this.cfg.authToken && this.cfg.from);
  }

  private auth() {
    return "Basic " + Buffer.from(`${this.cfg.accountSid}:${this.cfg.authToken}`).toString("base64");
  }

  private fromAddress() {
    const from = this.cfg.from.replace(/^whatsapp:/, "");
    return `whatsapp:${from.startsWith("+") ? from : "+" + from}`;
  }

  async sendText(to: string, body: string) {
    try {
      const res = await httpRequest(
        `https://api.twilio.com/2010-04-01/Accounts/${this.cfg.accountSid}/Messages.json`,
        {
          method: "POST",
          headers: { Authorization: this.auth(), "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ From: this.fromAddress(), To: `whatsapp:+${to}`, Body: body }).toString(),
        },
      );
      const data = res.data as { sid?: string; message?: string } | null;
      if (res.ok && data?.sid) return { ok: true as const, providerMessageId: data.sid };
      return { ok: false as const, error: `Twilio (${res.status}): ${data?.message ?? res.text}`, retryable: res.status === 429 || res.status >= 500 };
    } catch (e) {
      return { ok: false as const, error: describeError(e), retryable: true };
    }
  }

  async getStatus() {
    if (!this.isConfigured()) return { ok: false, state: "not_configured", details: "أدخل Account SID و Auth Token ورقم المرسل" };
    try {
      const res = await httpRequest(`https://api.twilio.com/2010-04-01/Accounts/${this.cfg.accountSid}.json`, {
        headers: { Authorization: this.auth() },
        timeoutMs: 10000,
      });
      const data = res.data as { status?: string; friendly_name?: string } | null;
      return { ok: data?.status === "active", state: data?.status ?? `HTTP ${res.status}`, details: data?.friendly_name ?? res.text };
    } catch (e) {
      return { ok: false, state: "error", details: describeError(e) };
    }
  }

  parseWebhook(payload: unknown): WebhookEvent[] {
    // Twilio يرسل form-urlencoded؛ مسار الـ webhook يحوّله إلى كائن
    const p = payload as Record<string, string>;
    if (p?.MessageSid && p.MessageStatus) {
      const map: Record<string, DeliveryStatus> = { sent: "SENT", delivered: "DELIVERED", read: "READ", failed: "FAILED", undelivered: "FAILED" };
      const status = map[p.MessageStatus];
      return status ? [{ type: "status", providerMessageId: p.MessageSid, status, error: p.ErrorMessage }] : [];
    }
    if (p?.From && p.Body !== undefined) {
      return [{ type: "incoming", phone: p.From.replace(/^whatsapp:\+?/, ""), text: p.Body }];
    }
    return [];
  }
}
