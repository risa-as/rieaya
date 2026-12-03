"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/action-form";
import { createSession, requireAdmin, requireUser } from "@/lib/auth";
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

/** تعديل بيانات مستخدم: الاسم، اسم الدخول، والصلاحية (لغير حسابك فقط) */
export async function updateUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  const name = str(fd, "name");
  const username = str(fd, "username").toLowerCase();
  if (!name) return { error: "أدخل الاسم" };
  if (name.length > 60) return { error: "الاسم طويل جداً" };
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return { error: "اسم الدخول: من 3 إلى 30 حرفاً إنجليزياً أو رقماً (يُسمح بـ . _ -)" };

  const user = await db.user.findUnique({ where: { id }, select: { id: true, username: true, name: true, role: true } });
  if (!user) return { error: "المستخدم غير موجود" };
  if (username !== user.username && (await db.user.findUnique({ where: { username } }))) return { error: `اسم الدخول «${username}» مستخدم لحساب آخر` };

  // لا يغيّر المدير صلاحيته بنفسه (حتى لا يُقفل النظام بدون مدير)
  const role = id === admin.id ? user.role : str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (name === user.name && username === user.username && role === user.role) return { error: "لم تغيّر أي شيء" };

  await db.user.update({ where: { id }, data: { name, username, role } });
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: username !== user.username ? `تم الحفظ. اسم الدخول الجديد: ${username}` : "تم حفظ التعديلات" };
}

/**
 * تغيير كلمة مرور مستخدم:
 * - أي مستخدم يغيّر كلمته بنفسه بعد إدخال الكلمة الحالية
 * - المدير يعيّن كلمة جديدة لأي مستخدم آخر بدون الكلمة القديمة
 * بعد التغيير تُلغى كل الجلسات السابقة لذلك الحساب (ويبقى من غيّر كلمته مسجلاً على هذا الجهاز).
 */
export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = str(fd, "id") || me.id;
  const self = id === me.id;
  if (!self && me.role !== "ADMIN") return { error: "لا تملك صلاحية تغيير كلمة مرور مستخدم آخر" };

  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length < 8) return { error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" };
  if (password.length > 128) return { error: "كلمة المرور طويلة جداً" };
  if (password !== confirm) return { error: "كلمتا المرور غير متطابقتين" };

  const user = await db.user.findUnique({ where: { id }, select: { passwordHash: true, name: true } });
  if (!user) return { error: "المستخدم غير موجود" };

  if (self) {
    const current = String(fd.get("current") ?? "");
    if (!current || !(await bcrypt.compare(current, user.passwordHash))) return { error: "كلمة المرور الحالية غير صحيحة" };
  }
  if (await bcrypt.compare(password, user.passwordHash)) return { error: "اختر كلمة مرور مختلفة عن الحالية" };

  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10), passwordChangedAt: new Date() } });
  if (self) await createSession(id);
  return { ok: self ? "تم تغيير كلمة المرور. سُجّل خروج أي جهاز آخر كان يستخدم حسابك." : `تم تغيير كلمة مرور ${user.name}، وسُجّل خروجه من كل الأجهزة.` };
}

export async function toggleUserAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  if (id === admin.id) return;
  const u = await db.user.findUnique({ where: { id } });
  if (u) await db.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/settings");
}
