import { getSettings, type AppSettings, type ProviderName } from "../settings";
import { GreenApiProvider } from "./providers/greenapi";
import { MetaCloudProvider } from "./providers/meta";
import { TwilioProvider } from "./providers/twilio";
import { UltraMsgProvider } from "./providers/ultramsg";
import type { ProviderStatus, SendResult, WhatsAppProvider } from "./types";

export type { WhatsAppProvider, SendResult, ProviderStatus, WebhookEvent } from "./types";

/** معطّل: يُستخدم عند اختيار "بدون مزود" (الإرسال اليدوي فقط) */
class NoneProvider implements WhatsAppProvider {
  readonly name = "none";
  readonly label = "بدون مزود (يدوي فقط)";
  readonly official = false;
  isConfigured() {
    return false;
  }
  async sendText(): Promise<SendResult> {
    return { ok: false, error: "لم يتم اختيار مزود واتساب — استخدم الإرسال اليدوي أو اختر مزوداً من الإعدادات" };
  }
  async getStatus(): Promise<ProviderStatus> {
    return { ok: false, state: "disabled", details: "الإرسال الآلي متوقف" };
  }
}

export const PROVIDER_OPTIONS: { value: ProviderName; label: string; official: boolean }[] = [
  { value: "greenapi", label: "Green API (غير رسمي — بدون توثيق)", official: false },
  { value: "ultramsg", label: "UltraMsg (غير رسمي — بدون توثيق)", official: false },
  { value: "meta", label: "WhatsApp Cloud API — Meta (رسمي)", official: true },
  { value: "twilio", label: "Twilio (رسمي)", official: true },
  { value: "none", label: "بدون مزود — إرسال يدوي فقط", official: false },
];

/** إنشاء المزود حسب الإعدادات — هذا هو المكان الوحيد الذي يعرف أسماء المزودين */
export function createProvider(s: AppSettings, name: ProviderName = s.whatsappProvider): WhatsAppProvider {
  switch (name) {
    case "greenapi":
      return new GreenApiProvider({ apiUrl: s.greenapiApiUrl, idInstance: s.greenapiIdInstance, apiToken: s.greenapiApiToken });
    case "ultramsg":
      return new UltraMsgProvider({ instanceId: s.ultramsgInstanceId, token: s.ultramsgToken });
    case "meta":
      return new MetaCloudProvider({ phoneNumberId: s.metaPhoneNumberId, accessToken: s.metaAccessToken, apiVersion: s.metaApiVersion });
    case "twilio":
      return new TwilioProvider({ accountSid: s.twilioAccountSid, authToken: s.twilioAuthToken, from: s.twilioWhatsappFrom });
    default:
      return new NoneProvider();
  }
}

export async function getProvider(): Promise<WhatsAppProvider> {
  return createProvider(await getSettings());
}
