/**
 * نقل الصور المحفوظة محلياً (uploads/) إلى UploadThing وتحديث روابطها في قاعدة البيانات.
 *   npx tsx scripts/migrate-images.ts          ← تنفيذ
 *   npx tsx scripts/migrate-images.ts --dry    ← عرض ما سيتم فقط
 * يشمل: صور الأدوية، صور المرضى، شعار الصيدلية. الملفات المحلية لا تُحذف.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { UTApi, UTFile } from "uploadthing/server";

const DRY = process.argv.includes("--dry");
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

if (!process.env.UPLOADTHING_TOKEN) throw new Error("UPLOADTHING_TOKEN غير موجود في .env");
const utapi = new UTApi({ token: process.env.UPLOADTHING_TOKEN });
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

/** يرفع ملفاً محلياً ويرجع رابطه الجديد */
async function upload(localUrl: string): Promise<string | null> {
  const rel = localUrl.replace("/api/uploads/", "");
  const full = path.join(UPLOAD_DIR, rel);
  if (!full.startsWith(UPLOAD_DIR)) return null;
  let data: Buffer;
  try {
    data = await readFile(full);
  } catch {
    console.log(`  ✖ الملف غير موجود: ${rel}`);
    return null;
  }
  const ext = rel.split(".").pop()!.toLowerCase();
  const name = rel.replace(/[\\/]/g, "-");
  if (DRY) return `(dry) ${name}`;
  const res = await utapi.uploadFiles(new UTFile([new Uint8Array(data)], name, { type: MIME[ext] ?? "application/octet-stream" }));
  if (res.error || !res.data) throw new Error(`فشل رفع ${rel}: ${res.error?.message}`);
  return res.data.ufsUrl;
}

async function main() {
  await db.connect();
  let done = 0;

  const tables = [
    { table: "Medication", col: "imageUrl", label: "tradeName" },
    { table: "Patient", col: "photoUrl", label: "cardNumber" },
  ];
  for (const t of tables) {
    const rows = (await db.query(`SELECT id, "${t.label}" AS label, "${t.col}" AS url FROM "${t.table}" WHERE "${t.col}" LIKE '/api/uploads/%'`)).rows;
    console.log(`\n${t.table}: ${rows.length} صورة محلية`);
    for (const r of rows) {
      const url = await upload(r.url);
      if (!url) continue;
      if (!DRY) await db.query(`UPDATE "${t.table}" SET "${t.col}"=$1 WHERE id=$2`, [url, r.id]);
      console.log(`  ✔ ${r.label} → ${url}`);
      done++;
    }
  }

  const logo = (await db.query(`SELECT value FROM "Setting" WHERE key='pharmacyLogoUrl'`)).rows[0]?.value as string | undefined;
  if (logo?.startsWith("/api/uploads/")) {
    const url = await upload(logo);
    if (url) {
      if (!DRY) await db.query(`UPDATE "Setting" SET value=$1 WHERE key='pharmacyLogoUrl'`, [url]);
      console.log(`\nشعار الصيدلية → ${url}`);
      done++;
    }
  }
  console.log(`\n${DRY ? "سيتم نقل" : "تم نقل"} ${done} صورة.`);
  await db.end();
}

main().catch(async (e) => {
  console.error(e);
  await db.end().catch(() => {});
  process.exit(1);
});
