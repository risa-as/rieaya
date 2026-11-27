import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";

async function main() {
  const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error("ضع ADMIN_PASSWORD (8 أحرف على الأقل) في ملف .env");

  const existing = await db.user.findUnique({ where: { username } });
  if (!existing) {
    await db.user.create({ data: { name: "المدير", username, role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`✔ تم إنشاء حساب المدير: ${username}`);
  } else {
    console.log(`• حساب المدير موجود: ${username}`);
  }

  if ((await db.messageTemplate.count()) === 0) {
    await db.messageTemplate.createMany({
      data: [
        {
          name: "تذكير بموعد الاستلام",
          category: "REMINDER",
          body: "مرحباً {الاسم} 🌿\nنذكّرك بموعد استلام أدويتك الشهرية من {الصيدلية} بتاريخ {موعد_الاستلام}.\nرقم هويتك: {الرقم}",
        },
        {
          name: "الأدوية جاهزة",
          category: "GENERAL",
          body: "مرحباً {الاسم}، أدويتك جاهزة للاستلام في {الصيدلية}. نتمنى لك دوام الصحة 💚",
        },
        {
          name: "تهنئة بالعيد",
          category: "MARKETING",
          body: "عيدكم مبارك {الاسم_الأول} 🌙\nكل عام وأنتم بخير وصحة — {الصيدلية}",
        },
      ],
    });
    console.log("✔ تمت إضافة قوالب رسائل جاهزة");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
