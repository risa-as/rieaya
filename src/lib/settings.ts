import { db } from "./db";

export type ProviderName = "greenapi" | "ultramsg" | "meta" | "twilio" | "none";
export type ReminderMode = "auto" | "manual" | "off";

export type AppSettings = {
  pharmacyName: string;
  pharmacyPhone: string;
  pharmacyAddress: string;
  pharmacyHours: string;
  pharmacyLogoUrl: string;

  // بطاقة الهوية
  cardShowDiseases: boolean;
  cardBackNote: string;

  whatsappProvider: ProviderName;
  greenapiApiUrl: string;
  greenapiIdInstance: string;
  greenapiApiToken: string;
  ultramsgInstanceId: string;
  ultramsgToken: string;
  metaPhoneNumberId: string;
  metaAccessToken: string;
  metaApiVersion: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioWhatsappFrom: string;

  // حماية الرقم من الحظر
  sendMinDelaySeconds: number;
  sendMaxDelaySeconds: number;
  dailyLimit: number;
  sendWindowStart: number;
  sendWindowEnd: number;

  // تذكير استلام الأدوية الشهرية
  reminderMode: ReminderMode;
  reminderTemplate: string;
};

const env = process.env;

export const DEFAULT_SETTINGS: AppSettings = {
  pharmacyName: "صيدليتي",
  pharmacyPhone: "",
  pharmacyAddress: "",
  pharmacyHours: "",
  pharmacyLogoUrl: "",

  // الأمراض مخفية افتراضياً: إذا ضاعت البطاقة لا تكشف معلومات صحية
  cardShowDiseases: false,
  cardBackNote: [
    "احضر هذه البطاقة معك في كل زيارة للصيدلية.",
    "تُمسح البطاقة لعرض أدويتك ومواعيد استلامها.",
    "عند فقدان البطاقة اتصل بالصيدلية لإصدار بديلة.",
  ].join("\n"),

  whatsappProvider: (env.WHATSAPP_PROVIDER as ProviderName) || "greenapi",
  greenapiApiUrl: env.GREENAPI_API_URL || "https://api.green-api.com",
  greenapiIdInstance: env.GREENAPI_ID_INSTANCE || "",
  greenapiApiToken: env.GREENAPI_API_TOKEN || "",
  ultramsgInstanceId: env.ULTRAMSG_INSTANCE_ID || "",
  ultramsgToken: env.ULTRAMSG_TOKEN || "",
  metaPhoneNumberId: env.META_PHONE_NUMBER_ID || "",
  metaAccessToken: env.META_ACCESS_TOKEN || "",
  metaApiVersion: env.META_API_VERSION || "v21.0",
  twilioAccountSid: env.TWILIO_ACCOUNT_SID || "",
  twilioAuthToken: env.TWILIO_AUTH_TOKEN || "",
  twilioWhatsappFrom: env.TWILIO_WHATSAPP_FROM || "",

  sendMinDelaySeconds: 10,
  sendMaxDelaySeconds: 30,
  dailyLimit: 200,
  sendWindowStart: 9,
  sendWindowEnd: 21,

  reminderMode: "manual",
  reminderTemplate:
    "مرحباً {الاسم} 🌿\nنذكّرك أن موعد استلام أدويتك الشهرية من {الصيدلية} هو {موعد_الاستلام}.\nرقم هويتك: {الرقم}\nلإيقاف الرسائل أرسل: إيقاف",
};

const NUMBER_KEYS: (keyof AppSettings)[] = [
  "sendMinDelaySeconds",
  "sendMaxDelaySeconds",
  "dailyLimit",
  "sendWindowStart",
  "sendWindowEnd",
];

const BOOLEAN_KEYS: (keyof AppSettings)[] = ["cardShowDiseases"];

/** الحقول السرية: لا تُعرض كاملة في الواجهة */
export const SECRET_KEYS: (keyof AppSettings)[] = [
  "greenapiApiToken",
  "ultramsgToken",
  "metaAccessToken",
  "twilioAuthToken",
];

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.setting.findMany({ where: { key: { not: "card_seq" } } });
  const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    const key = row.key as keyof AppSettings;
    // قيمة فارغة في قاعدة البيانات للحقول السرية = استخدم قيمة .env
    if (row.value === "" && SECRET_KEYS.includes(key)) continue;
    result[key] = NUMBER_KEYS.includes(key) ? Number(row.value) : BOOLEAN_KEYS.includes(key) ? row.value === "true" : row.value;
  }
  return result as AppSettings;
}

export async function saveSettings(values: Partial<AppSettings>) {
  const entries = Object.entries(values).filter(
    ([key, value]) => key in DEFAULT_SETTINGS && value !== undefined,
  );
  await db.$transaction(
    entries.map(([key, value]) =>
      db.setting.upsert({
        where: { key },
        create: { key, value: String(value) },
        update: { value: String(value) },
      }),
    ),
  );
}

/** رقم هوية جديد بشكل ذرّي: CH-00001 */
export async function nextCardNumber(): Promise<string> {
  const rows = await db.$queryRaw<{ value: string }[]>`
    INSERT INTO "Setting" ("key", "value") VALUES ('card_seq', '1')
    ON CONFLICT ("key") DO UPDATE SET "value" = (CAST("Setting"."value" AS INTEGER) + 1)::text
    RETURNING "value"`;
  return "CH-" + rows[0].value.padStart(5, "0");
}

/** رقم الهوية المتوقع للمريض القادم (للعرض فقط — لا يحجز الرقم) */
export async function peekNextCardNumber(): Promise<string> {
  const row = await db.setting.findUnique({ where: { key: "card_seq" } });
  return "CH-" + String((Number(row?.value) || 0) + 1).padStart(5, "0");
}
