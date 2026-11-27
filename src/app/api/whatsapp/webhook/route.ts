import { NextResponse, type NextRequest } from "next/server";
import { handleWebhookEvents } from "@/lib/messaging";
import { getSettings, type ProviderName } from "@/lib/settings";
import { createProvider } from "@/lib/whatsapp";

/**
 * عنوان الـ webhook الذي تضعه في لوحة المزود:
 *   https://<موقعك>/api/whatsapp/webhook?token=<WEBHOOK_SECRET>
 * (اختياري) &provider=greenapi|ultramsg|meta|twilio  — الافتراضي هو المزود الحالي
 */
function authorized(req: NextRequest) {
  const secret = process.env.WEBHOOK_SECRET;
  return Boolean(secret) && req.nextUrl.searchParams.get("token") === secret;
}

// تحقق Meta من الـ webhook
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.WEBHOOK_SECRET) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return NextResponse.json({ ok: authorized(req) });
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const s = await getSettings();
  const name = (req.nextUrl.searchParams.get("provider") as ProviderName) || s.whatsappProvider;
  const provider = createProvider(s, name);

  let payload: unknown;
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded")) {
    payload = Object.fromEntries(new URLSearchParams(await req.text()));
  } else {
    payload = await req.json().catch(() => null);
  }

  const events = provider.parseWebhook?.(payload) ?? [];  await handleWebhookEvents(events);
  return NextResponse.json({ ok: true, events: events.length });
}
