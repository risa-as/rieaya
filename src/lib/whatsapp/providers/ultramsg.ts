import { describeError, httpRequest, type DeliveryStatus, type WebhookEvent, type WhatsAppProvider } from "../types";

/**
 * UltraMsg — بوابة غير رسمية.
 * التوثيق: https://docs.ultramsg.com/
 */
export class UltraMsgProvider implements WhatsAppProvider {
  readonly name = "ultramsg";
  readonly label = "UltraMsg";
  readonly official = false;

  constructor(private cfg: { instanceId: string; token: string }) {}

  isConfigured() {
    return Boolean(this.cfg.instanceId && this.cfg.token);
  }

  private base() {
    const id = this.cfg.instanceId.startsWith("instance") ? this.cfg.instanceId : `instance${this.cfg.instanceId}`;
    return `https://api.ultramsg.com/${id}`;
  }

  async sendText(to: string, body: string) {
    try {
      const res = await httpRequest(`${this.base()}/messages/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: this.cfg.token, to: `+${to}`, body }).toString(),
      });
      const data = res.data as { sent?: string | boolean; id?: number | string; error?: unknown; message?: string } | null;
      if (res.ok && (data?.sent === "true" || data?.sent === true)) {
        return { ok: true as const, providerMessageId: data?.id != null ? String(data.id) : undefined };
      }
      const err = typeof data?.error === "string" ? data.error : JSON.stringify(data?.error ?? data?.message ?? res.text);
      return { ok: false as const, error: `UltraMsg (${res.status}): ${err}`, retryable: res.status >= 500 };
    } catch (e) {
      return { ok: false as const, error: describeError(e), retryable: true };
    }
  }

  async getStatus() {
    if (!this.isConfigured()) return { ok: false, state: "not_configured", details: "أدخل Instance ID و Token" };
    try {
      const res = await httpRequest(`${this.base()}/instance/status?token=${encodeURIComponent(this.cfg.token)}`, { timeoutMs: 10000 });
      const data = res.data as { status?: { accountStatus?: { status?: string; substatus?: string } } } | null;
      const state = data?.status?.accountStatus?.status ?? `HTTP ${res.status}`;
      return { ok: state === "authenticated", state, details: state === "authenticated" ? "متصل ✅" : res.text };
    } catch (e) {
      return { ok: false, state: "error", details: describeError(e) };
    }
  }

  parseWebhook(payload: unknown): WebhookEvent[] {
    const p = payload as { event_type?: string; data?: { id?: string; from?: string; body?: string; ack?: string; fromMe?: boolean } };
    const d = p?.data;
    if (!d) return [];
    if (p.event_type === "message_ack" && d.id) {
      const map: Record<string, DeliveryStatus> = { server: "SENT", device: "DELIVERED", read: "READ", played: "READ" };
      const status = map[d.ack ?? ""];
      return status ? [{ type: "status", providerMessageId: String(d.id), status }] : [];
    }
    if (p.event_type === "message_received" && !d.fromMe && d.from?.endsWith("@c.us")) {
      return [{ type: "incoming", phone: d.from.replace("@c.us", ""), text: d.body ?? "" }];
    }
    return [];
  }
}
