import { describeError, httpRequest, type DeliveryStatus, type WebhookEvent, type WhatsAppProvider } from "../types";

/**
 * WhatsApp Cloud API الرسمي من Meta.
 * ملاحظة: الرسائل النصية الحرة تُقبل فقط خلال 24 ساعة من آخر رسالة من المريض.
 * خارج هذه النافذة يجب استخدام قوالب معتمدة من Meta.
 */
export class MetaCloudProvider implements WhatsAppProvider {
  readonly name = "meta";
  readonly label = "WhatsApp Cloud API (Meta)";
  readonly official = true;

  constructor(private cfg: { phoneNumberId: string; accessToken: string; apiVersion: string }) {}

  isConfigured() {
    return Boolean(this.cfg.phoneNumberId && this.cfg.accessToken);
  }

  private base() {
    return `https://graph.facebook.com/${this.cfg.apiVersion || "v21.0"}/${this.cfg.phoneNumberId}`;
  }

  async sendText(to: string, body: string) {
    try {
      const res = await httpRequest(`${this.base()}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.cfg.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }),
      });
      const data = res.data as { messages?: { id: string }[]; error?: { message?: string; code?: number } } | null;
      if (res.ok && data?.messages?.[0]?.id) return { ok: true as const, providerMessageId: data.messages[0].id };
      const hint = data?.error?.code === 131047 ? " (خارج نافذة 24 ساعة — يلزم قالب معتمد)" : "";
      return {
        ok: false as const,
        error: `Meta (${res.status}): ${data?.error?.message ?? res.text}${hint}`,
        retryable: res.status === 429 || res.status >= 500,
      };
    } catch (e) {
      return { ok: false as const, error: describeError(e), retryable: true };
    }
  }

  async getStatus() {
    if (!this.isConfigured()) return { ok: false, state: "not_configured", details: "أدخل Phone Number ID و Access Token" };
    try {
      const res = await httpRequest(`${this.base()}?fields=display_phone_number,verified_name,quality_rating`, {
        headers: { Authorization: `Bearer ${this.cfg.accessToken}` },
        timeoutMs: 10000,
      });
      const data = res.data as { display_phone_number?: string; verified_name?: string; quality_rating?: string } | null;
      if (res.ok && data?.display_phone_number) {
        return { ok: true, state: "connected", details: `${data.verified_name ?? ""} ${data.display_phone_number} — الجودة: ${data.quality_rating ?? "?"}` };
      }
      return { ok: false, state: `HTTP ${res.status}`, details: res.text };
    } catch (e) {
      return { ok: false, state: "error", details: describeError(e) };
    }
  }

  parseWebhook(payload: unknown): WebhookEvent[] {
    type Change = {
      value?: {
        statuses?: { id: string; status: string; errors?: { title?: string }[] }[];
        messages?: { from: string; type: string; text?: { body?: string } }[];
      };
    };
    const p = payload as { entry?: { changes?: Change[] }[] };
    const events: WebhookEvent[] = [];
    const map: Record<string, DeliveryStatus> = { sent: "SENT", delivered: "DELIVERED", read: "READ", failed: "FAILED" };
    for (const entry of p?.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const s of change.value?.statuses ?? []) {
          const status = map[s.status];
          if (status) events.push({ type: "status", providerMessageId: s.id, status, error: s.errors?.[0]?.title });
        }
        for (const m of change.value?.messages ?? []) {
          events.push({ type: "incoming", phone: m.from, text: m.text?.body ?? "" });
        }
      }
    }
    return events;
  }
}
