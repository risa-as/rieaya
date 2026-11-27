/**
 * بيانات عرض واقعية: أدوية بصور عبواتها + مرضى بسجل صرف ورسائل.
 *
 *   npx tsx scripts/sample-data.ts          ← إضافة البيانات
 *   npx tsx scripts/sample-data.ts remove   ← حذف كل ما أضافه هذا السكربت فقط
 *
 * يحفظ معرّفات ما أضافه في uploads/sample-data.json ليتمكن من حذفه لاحقاً
 * دون المساس ببياناتك الحقيقية. مصادر الصور: prisma/sample-data/images/CREDITS.md
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { db } from "../src/lib/db";
import { recomputeNextRefill } from "../src/lib/supply";

const ROOT = process.cwd();
const IMAGES = path.join(ROOT, "prisma", "sample-data", "images");
const UPLOADS = path.join(ROOT, "uploads", "medications");
const MANIFEST = path.join(ROOT, "uploads", "sample-data.json");

type Manifest = { patients: string[]; medications: string[]; images: string[] };

/* ====================== الأدوية ====================== */

const MEDS = {
  siofor: { tradeName: "Siofor", scientificName: "Metformin", strength: "500mg", form: "حبوب", packSize: 60, packUnit: "حبة", notes: "يؤخذ مع الأكل أو بعده مباشرة" },
  januvia: { tradeName: "Januvia", scientificName: "Sitagliptin", strength: "100mg", form: "حبوب", packSize: 28, packUnit: "حبة" },
  toujeo: { tradeName: "Toujeo SoloStar", scientificName: "Insulin glargine", strength: "300 U/ml", form: "أنسولين قلم", packSize: 450, packUnit: "وحدة", notes: "يُحفظ القلم غير المفتوح في الثلاجة" },
  concor: { tradeName: "Concor", scientificName: "Bisoprolol", strength: "5mg", form: "حبوب", packSize: 30, packUnit: "حبة" },
  norvasc: { tradeName: "Norvasc", scientificName: "Amlodipine", strength: "5mg", form: "حبوب", packSize: 30, packUnit: "حبة" },
  codiovan: { tradeName: "Co-Diovan", scientificName: "Valsartan + Hydrochlorothiazide", strength: "80/12.5mg", form: "حبوب", packSize: 28, packUnit: "حبة" },
  furosemide: { tradeName: "Furosemide", scientificName: "Furosemide", strength: "40mg", form: "حبوب", packSize: 30, packUnit: "حبة", notes: "يؤخذ صباحاً" },
  plavix: { tradeName: "Plavix", scientificName: "Clopidogrel", strength: "75mg", form: "حبوب", packSize: 28, packUnit: "حبة" },
  xarelto: { tradeName: "Xarelto", scientificName: "Rivaroxaban", strength: "20mg", form: "حبوب", packSize: 28, packUnit: "حبة", notes: "مع وجبة العشاء" },
  sortis: { tradeName: "Sortis", scientificName: "Atorvastatin", strength: "40mg", form: "حبوب", packSize: 30, packUnit: "حبة" },
  rosuvastatin: { tradeName: "Rosuvastatin Teva", scientificName: "Rosuvastatin", strength: "20mg", form: "حبوب", packSize: 30, packUnit: "حبة" },
  levothyroxine: { tradeName: "Levothyroxine", scientificName: "Levothyroxine sodium", strength: "25mcg", form: "حبوب", packSize: 28, packUnit: "حبة", notes: "على معدة فارغة قبل الفطور بنصف ساعة" },
  omeprazole: { tradeName: "Omeprazole", scientificName: "Omeprazole", strength: "20mg", form: "كبسول", packSize: 28, packUnit: "كبسولة" },
  milurit: { tradeName: "Milurit", scientificName: "Allopurinol", strength: "100mg", form: "حبوب", packSize: 30, packUnit: "حبة" },
  ventolin: { tradeName: "Ventolin Inhaler N", scientificName: "Salbutamol", strength: "100mcg", form: "بخاخ", packSize: 200, packUnit: "بخة" },
  paracetamol: { tradeName: "Paracetamol", scientificName: "Paracetamol", strength: "500mg", form: "حبوب", packSize: 20, packUnit: "حبة" },
} as const;
type MedKey = keyof typeof MEDS;

const IMAGE_FILE: Record<MedKey, string> = {
  siofor: "siofor.jpg", januvia: "januvia.jpg", toujeo: "toujeo.jpg", concor: "concor.jpg", norvasc: "norvasc.jpg",
  codiovan: "codiovan.jpg", furosemide: "furosemid.jpg", plavix: "plavix.jpg", xarelto: "xarelto.jpg", sortis: "sortis.jpg",
  rosuvastatin: "rosuteva.jpg", levothyroxine: "levothyroxine.jpg", omeprazole: "omeprazole.jpg", milurit: "allopurinol.jpg",
  ventolin: "ventolin.jpg", paracetamol: "paracetamol.jpg",
};

/* ====================== المرضى ====================== */

// [الدواء، الجرعة، المرات يومياً، العبوات في كل صرف، عند الحاجة]
type Rx = [MedKey, number, number, number, boolean?];
type P = {
  name: string;
  gender: "ذكر" | "أنثى";
  birthYear: number;
  phone: string | null;
  diseases: string[];
  rx: Rx[];
  /** قبل كم يوم كان آخر صرف (null = لم يُصرف له بعد) */
  lastAgo: number | null;
  /** عدد مرات الصرف السابقة */
  visits: number;
  notes?: string;
  active?: boolean;
  reminderDaysBefore?: number;
};

const PATIENTS: P[] = [
  { name: "أحمد جاسم محمد العبيدي", gender: "ذكر", birthYear: 1958, phone: "07714385206", diseases: ["سكري", "ضغط"], rx: [["siofor", 1, 2, 1], ["concor", 1, 1, 1], ["sortis", 1, 1, 1]], lastAgo: 33, visits: 5 },
  { name: "فاطمة حسين علي الربيعي", gender: "أنثى", birthYear: 1965, phone: "07802916437", diseases: ["سكري", "كوليسترول"], rx: [["januvia", 1, 1, 1], ["siofor", 1, 2, 1], ["rosuvastatin", 1, 1, 1]], lastAgo: 28, visits: 6, notes: "تفضّل الاستلام بعد العصر" },
  { name: "علي كاظم جواد الموسوي", gender: "ذكر", birthYear: 1950, phone: "07901247758", diseases: ["قلب", "ضغط"], rx: [["plavix", 1, 1, 1], ["concor", 1, 1, 1], ["sortis", 1, 1, 1], ["furosemide", 1, 1, 1]], lastAgo: 24, visits: 7, notes: "يستلم عنه ابنه حيدر" },
  { name: "زينب عبد الأمير حسن", gender: "أنثى", birthYear: 1972, phone: "07735520194", diseases: ["غدة درقية"], rx: [["levothyroxine", 1, 1, 1]], lastAgo: 10, visits: 4 },
  { name: "محمد صالح مهدي الجبوري", gender: "ذكر", birthYear: 1962, phone: "07818843672", diseases: ["سكري"], rx: [["toujeo", 30, 1, 2], ["siofor", 1, 2, 1]], lastAgo: 34, visits: 5, notes: "يحتاج إبر أقلام (BD 4mm) مع كل صرف" },
  { name: "سعاد كريم عباس", gender: "أنثى", birthYear: 1955, phone: "07502374419", diseases: ["ضغط"], rx: [["codiovan", 1, 1, 1], ["norvasc", 1, 1, 1]], lastAgo: 5, visits: 6 },
  { name: "حسن فاضل ناصر", gender: "ذكر", birthYear: 1980, phone: "07726618035", diseases: ["ربو"], rx: [["ventolin", 2, 2, 1], ["paracetamol", 1, 1, 1, true]], lastAgo: 47, visits: 3 },
  { name: "نور الهدى ستار جبار", gender: "أنثى", birthYear: 1988, phone: "07809153376", diseases: ["ربو"], rx: [["ventolin", 2, 1, 1, true]], lastAgo: 15, visits: 2 },
  { name: "عبد الله رحيم خلف", gender: "ذكر", birthYear: 1948, phone: "07901863524", diseases: ["روماتيزم", "ضغط"], rx: [["milurit", 1, 1, 1], ["norvasc", 1, 1, 1], ["furosemide", 1, 1, 1]], lastAgo: 29, visits: 8, reminderDaysBefore: 2 },
  { name: "مريم طالب عيسى", gender: "أنثى", birthYear: 1968, phone: "07714027781", diseases: ["قلب"], rx: [["xarelto", 1, 1, 1], ["concor", 1, 1, 1]], lastAgo: 12, visits: 5, notes: "تحسس من البنسلين" },
  { name: "كريم عباس داود", gender: "ذكر", birthYear: 1960, phone: "07832650918", diseases: ["سكري"], rx: [["siofor", 1, 2, 1], ["omeprazole", 1, 1, 1]], lastAgo: 30, visits: 4 },
  { name: "رقية يوسف إبراهيم", gender: "أنثى", birthYear: 1975, phone: "07519947263", diseases: ["سكري"], rx: [["januvia", 1, 1, 1], ["siofor", 1, 2, 1]], lastAgo: 20, visits: 3 },
  { name: "جاسم محمد حمود التميمي", gender: "ذكر", birthYear: 1952, phone: "07724481190", diseases: ["قلب", "سكري", "كوليسترول"], rx: [["plavix", 1, 1, 1], ["rosuvastatin", 1, 1, 1], ["siofor", 1, 2, 1], ["paracetamol", 1, 2, 1, true]], lastAgo: 25, visits: 6 },
  { name: "هدى ناظم سلمان", gender: "أنثى", birthYear: 1970, phone: "07805538642", diseases: ["ضغط"], rx: [["codiovan", 1, 1, 1]], lastAgo: 0, visits: 4 },
  { name: "مصطفى قاسم عبيد", gender: "ذكر", birthYear: 1985, phone: "07716209354", diseases: ["صرع"], rx: [], lastAgo: null, visits: 0 },
  { name: "إلهام غازي فرحان", gender: "أنثى", birthYear: 1963, phone: "07907716528", diseases: ["غدة درقية", "ضغط"], rx: [["levothyroxine", 1, 1, 1], ["norvasc", 1, 1, 1]], lastAgo: 18, visits: 5 },
  { name: "ياسين عادل حميد", gender: "ذكر", birthYear: 1957, phone: "07821174039", diseases: ["كلى", "ضغط"], rx: [["furosemide", 1, 1, 1], ["norvasc", 1, 1, 1], ["omeprazole", 1, 1, 1]], lastAgo: 72, visits: 3, active: false, notes: "انتقل للعلاج في محافظة أخرى" },
  { name: "أسماء جبار كاظم", gender: "أنثى", birthYear: 1990, phone: null, diseases: ["سكري"], rx: [["siofor", 1, 2, 1]], lastAgo: 8, visits: 2 },
];

/* ====================== أدوات ====================== */

const DAY = 86400000;
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** تاريخ قبل N يوم في ساعة عمل (9 ص – 8 م بتوقيت بغداد) */
function daysAgoAt(n: number) {
  const d = new Date(Date.now() - n * DAY);
  if (n === 0) return new Date(Date.now() - (20 + Math.floor(rand() * 90)) * 60000);
  d.setUTCHours(6 + Math.floor(rand() * 11), Math.floor(rand() * 60), 0, 0);
  return d;
}

async function nextCardNumber() {
  const rows = await db.$queryRaw<{ value: string }[]>`
    INSERT INTO "Setting" ("key", "value") VALUES ('card_seq', '1')
    ON CONFLICT ("key") DO UPDATE SET "value" = (CAST("Setting"."value" AS INTEGER) + 1)::text
    RETURNING "value"`;
  return "CH-" + rows[0].value.padStart(5, "0");
}

async function readManifest(): Promise<Manifest | null> {
  if (!existsSync(MANIFEST)) return null;
  return JSON.parse(await readFile(MANIFEST, "utf8"));
}

/* ====================== الإضافة ====================== */

async function add() {
  if (await readManifest()) {
    console.log("البيانات مضافة مسبقاً. احذفها أولاً: npx tsx scripts/sample-data.ts remove");
    return;
  }
  const admin = await db.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { createdAt: "asc" } });
  const pharmacy = (await db.setting.findUnique({ where: { key: "pharmacyName" } }))?.value || "الصيدلية";
  const manifest: Manifest = { patients: [], medications: [], images: [] };
  const save = () => writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
  await mkdir(UPLOADS, { recursive: true });

  // الأدوية + صورها
  const medIds = {} as Record<MedKey, string>;
  for (const [key, m] of Object.entries(MEDS) as [MedKey, (typeof MEDS)[MedKey]][]) {
    const file = `${randomUUID()}.jpg`;
    await copyFile(path.join(IMAGES, IMAGE_FILE[key]), path.join(UPLOADS, file));
    manifest.images.push(file);
    const created = await db.medication.create({
      data: { ...m, imageUrl: `/api/uploads/medications/${file}`, createdAt: new Date(Date.now() - 200 * DAY) },
    });
    medIds[key] = created.id;
    manifest.medications.push(created.id);
    await save();
  }
  console.log(`✔ ${Object.keys(MEDS).length} دواء مع صورها`);

  // المرضى
  for (const p of PATIENTS) {
    const regular = p.rx.filter((r) => !r[4]);
    const cycle = regular.length
      ? Math.min(...regular.map(([k, dose, times, packs]) => Math.floor((packs * MEDS[k].packSize) / (dose * times))))
      : 30;
    const visitsAgo = p.lastAgo === null ? [] : Array.from({ length: p.visits }, (_, i) => p.lastAgo! + i * cycle + (i ? Math.floor(rand() * 3) : 0));
    const firstAgo = visitsAgo.at(-1) ?? 3;
    const whatsapp = p.phone ? "964" + p.phone.slice(1) : null;

    const patient = await db.patient.create({
      data: {
        cardNumber: await nextCardNumber(),
        fullName: p.name,
        phone: p.phone,
        whatsapp,
        gender: p.gender,
        birthYear: p.birthYear,
        diseases: p.diseases,
        notes: p.notes ?? null,
        active: p.active ?? true,
        refillIntervalDays: 30,
        reminderDaysBefore: p.reminderDaysBefore ?? 3,
        createdAt: new Date(Date.now() - (firstAgo + 2) * DAY),
      },
    });
    manifest.patients.push(patient.id);
    await save();

    for (const [k, dose, times, packs, asNeeded] of p.rx) {
      await db.patientMedication.create({
        data: { patientId: patient.id, medicationId: medIds[k], doseAmount: dose, timesPerDay: times, defaultPacks: packs, asNeeded: !!asNeeded, notes: ("notes" in MEDS[k] ? (MEDS[k] as { notes: string }).notes : null) },
      });
    }

    // سجل الصرف من الأقدم للأحدث
    let last: Date | null = null;
    for (const ago of [...visitsAgo].reverse()) {
      const at = daysAgoAt(ago);
      await db.dispensing.create({
        data: {
          patientId: patient.id,
          userId: admin?.id ?? null,
          dispensedAt: at,
          items: {
            create: p.rx
              .filter((r) => !r[4] || rand() < 0.4)
              .map(([k, , , packs]) => ({ medicationId: medIds[k], packs, units: packs * MEDS[k].packSize })),
          },
        },
      });
      last = at;
    }
    if (last) await db.patient.update({ where: { id: patient.id }, data: { lastDispensedAt: last } });

    // رسائل: تذكير قبل كل استلام سابق + رسالة يدوية أحياناً
    if (whatsapp && visitsAgo.length > 1) {
      const first = p.name.split(" ")[0];
      for (const ago of visitsAgo.slice(0, -1).slice(0, 3)) {
        const sentAt = daysAgoAt(ago + (p.reminderDaysBefore ?? 3));
        const statuses = ["READ", "READ", "DELIVERED"] as const;
        await db.message.create({
          data: {
            patientId: patient.id,
            phone: whatsapp,
            body: `مرحباً ${p.name} 🌿\nنذكّرك بموعد استلام أدويتك الشهرية من ${pharmacy}.\nرقم هويتك: ${patient.cardNumber}`,
            channel: "API",
            source: "REMINDER",
            status: statuses[Math.floor(rand() * statuses.length)],
            attempts: 1,
            scheduledFor: sentAt,
            sentAt,
            createdAt: sentAt,
          },
        });
      }
      if (rand() < 0.5) {
        const sentAt = daysAgoAt(visitsAgo[0]);
        await db.message.create({
          data: {
            patientId: patient.id,
            phone: whatsapp,
            body: `مرحباً ${first}، أدويتك جاهزة للاستلام في ${pharmacy}. نتمنى لك دوام الصحة 💚`,
            channel: "MANUAL",
            source: "DIRECT",
            status: "MANUAL",
            createdById: admin?.id ?? null,
            scheduledFor: sentAt,
            sentAt,
            createdAt: sentAt,
          },
        });
      }
    }

    await recomputeNextRefill(patient.id);
  }
  console.log(`✔ ${PATIENTS.length} مريض مع سجل الصرف والرسائل`);
}

/* ====================== الحذف ====================== */

async function remove() {
  const m = await readManifest();
  if (!m) return console.log("لا توجد بيانات مضافة بهذا السكربت.");
  await db.message.deleteMany({ where: { patientId: { in: m.patients } } });
  await db.patient.deleteMany({ where: { id: { in: m.patients } } });
  const used = await db.patientMedication.findMany({ where: { medicationId: { in: m.medications } }, select: { medicationId: true } });
  const keep = new Set(used.map((u) => u.medicationId));
  const drop = await db.medication.findMany({ where: { id: { in: m.medications.filter((id) => !keep.has(id)) } }, select: { id: true, imageUrl: true } });
  await db.medication.deleteMany({ where: { id: { in: drop.map((d) => d.id) } } });
  for (const d of drop) {
    const f = d.imageUrl?.split("/").pop();
    if (f && m.images.includes(f)) await unlink(path.join(UPLOADS, f)).catch(() => {});
  }
  await unlink(MANIFEST);
  console.log(`✔ حُذف ${m.patients.length} مريض و${m.medications.length - keep.size} دواء${keep.size ? ` (بقي ${keep.size} دواء أضفته لمرضاك)` : ""}`);
}

(process.argv[2] === "remove" ? remove() : add())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
