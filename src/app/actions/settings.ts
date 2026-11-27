"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/action-form";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { deleteImage, saveImage } from "@/lib/uploads";
import { DEFAULT_SETTINGS, getSettings, saveSettings, SECRET_KEYS, type AppSettings, type ProviderName, type ReminderMode } from "@/lib/settings";
import { createProvider } from "@/lib/whatsapp";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string, min: number, max: number, def: number) => {
  const n = Number(str(fd, k));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const provider = str(fd, "whatsappProvider") as ProviderName;
  if (!["greenapi", "ultramsg", "meta", "twilio", "none"].includes(provider)) return { error: "مزود غير معروف" };
  const reminderMode = str(fd, "reminderMode") as ReminderMode;

  const values: Partial<AppSettings> = {
    pharmacyName: str(fd, "pharmacyName") || DEFAULT_SETTINGS.pharmacyName,
    pharmacyPhone: str(fd, "pharmacyPhone"),
    pharmacyAddress: str(fd, "pharmacyAddress"),
    pharmacyHours: str(fd, "pharmacyHours"),
    cardShowDiseases: fd.get("cardShowDiseases") === "on",
    cardBackNote: str(fd, "cardBackNote") || DEFAULT_SETTINGS.cardBackNote,
    whatsappProvider: provider,
    greenapiApiUrl: str(fd, "greenapiApiUrl") || DEFAULT_SETTINGS.greenapiApiUrl,
    greenapiIdInstance: str(fd, "greenapiIdInstance"),
    ultramsgInstanceId: str(fd, "ultramsgInstanceId"),
    metaPhoneNumberId: str(fd, "metaPhoneNumberId"),
    metaApiVersion: str(fd, "metaApiVersion") || "v21.0",
    twilioAccountSid: str(fd, "twilioAccountSid"),
    twilioWhatsappFrom: str(fd, "twilioWhatsappFrom"),
    sendMinDelaySeconds: num(fd, "sendMinDelaySeconds", 1, 600, 10),
    sendMaxDelaySeconds: num(fd, "sendMaxDelaySeconds", 1, 600, 30),
    dailyLimit: num(fd, "dailyLimit", 1, 100000, 200),
    sendWindowStart: num(fd, "sendWindowStart", 0, 23, 9),
    sendWindowEnd: num(fd, "sendWindowEnd", 1, 24, 21),
    reminderMode: ["auto", "manual", "off"].includes(reminderMode) ? reminderMode : "manual",
    reminderTemplate: str(fd, "reminderTemplate") || DEFAULT_SETTINGS.reminderTemplate,
  };
  if (values.sendMaxDelaySeconds! < values.sendMinDelaySeconds!) values.sendMaxDelaySeconds = values.sendMinDelaySeconds;
  if (values.sendWindowEnd! <= values.sendWindowStart!) return { error: "ساعة نهاية الإرسال يجب أن تكون بعد ساعة البداية" };

  // شعار الصيدلية: رفع جديد يستبدل القديم، أو حذف عند الطلب
  const current = await getSettings();
  try {
    const logo = await saveImage(fd.get("pharmacyLogo"), "branding");
    if (logo) {
      values.pharmacyLogoUrl = logo;
      await deleteImage(current.pharmacyLogoUrl);
    } else if (fd.get("removeLogo") === "on") {
      values.pharmacyLogoUrl = "";
      await deleteImage(current.pharmacyLogoUrl);
    }
  } catch (e) {
    return { error: (e as Error).message };
  }

  // الحقول السرية: تُحفظ فقط إذا كُتبت قيمة جديدة
  for (const key of SECRET_KEYS) {
    const v = str(fd, key);
    if (v) (values as Record<string, string>)[key] = v;
  }

  await saveSettings(values);
  revalidatePath("/", "layout");
  return { ok: "تم حفظ الإعدادات ✅" };
}

export async function testProviderAction(): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const provider = createProvider(s);
  const status = await provider.getStatus();
  return status.ok
    ? { ok: `${provider.label}: ${status.details ?? status.state}` }
    : { error: `${provider.label}: ${status.details ?? status.state}` };
}

export async function sendTestAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const phone = normalizePhone(str(fd, "phone"));
  if (!phone) return { error: "رقم غير صحيح" };
  const s = await getSettings();
  const provider = createProvider(s);
  const body = str(fd, "body") || `رسالة تجربة من نظام ${s.pharmacyName} ✅`;
  const r = await provider.sendText(phone, body);
  await db.message.create({
    data: {
      phone,
      body,
      source: "TEST",
      channel: "API",
      provider: provider.name,
      status: r.ok ? "SENT" : "FAILED",
      sentAt: r.ok ? new Date() : null,
      providerMessageId: r.ok ? r.providerMessageId : null,
      error: r.ok ? null : r.error,
      createdById: user.id,
    },
  });
  return r.ok ? { ok: "تم إرسال رسالة التجربة ✅" } : { error: r.error };
}

// ============ المستخدمون ============

export async function createUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name");
  const username = str(fd, "username").toLowerCase();
  const password = str(fd, "password");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (!name || !/^[a-z0-9._-]{3,}$/.test(username)) return { error: "اسم المستخدم: 3 أحرف إنجليزية/أرقام على الأقل" };
  if (password.length < 8) return { error: "كلمة المرور 8 أحرف على الأقل" };
  if (await db.user.findUnique({ where: { username } })) return { error: "اسم المستخدم موجود مسبقاً" };
  await db.user.create({ data: { name, username, role, passwordHash: await bcrypt.hash(password, 10) } });
  revalidatePath("/settings");
  return { ok: `تم إنشاء حساب ${name}` };
}

export async function resetPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const password = str(fd, "password");
  if (password.length < 8) return { error: "كلمة المرور 8 أحرف على الأقل" };
  await db.user.update({ where: { id: str(fd, "id") }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  return { ok: "تم تغيير كلمة المرور" };
}

export async function toggleUserAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  if (id === admin.id) return;
  const u = await db.user.findUnique({ where: { id } });
  if (u) await db.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/settings");
}
