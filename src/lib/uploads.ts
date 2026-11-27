import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { UTApi, UTFile } from "uploadthing/server";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");
export const MAX_IMAGE_MB = 8;
const MAX_SIZE = MAX_IMAGE_MB * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type UploadFolder = "medications" | "patients" | "branding";

/** الصور تُحفظ على UploadThing عند وجود المفتاح، وإلا محلياً في مجلد uploads (للتطوير فقط) */
const utapi = process.env.UPLOADTHING_TOKEN ? new UTApi({ token: process.env.UPLOADTHING_TOKEN }) : null;

/** هل الرابط لملف على UploadThing؟ */
export function isUploadThingUrl(url: string) {
  try {
    const h = new URL(url).hostname;
    return h.endsWith(".ufs.sh") || h === "utfs.io" || h.endsWith(".utfs.io");
  } catch {
    return false;
  }
}

/** مفتاح الملف من رابط UploadThing: .../f/<key> */
function uploadThingKey(url: string) {
  const m = new URL(url).pathname.match(/\/f\/([^/]+)$/);
  return m?.[1] ?? null;
}

/** يرفع بيانات صورة إلى UploadThing ويرجع رابطها الدائم */
export async function uploadBuffer(data: Buffer | Uint8Array, name: string, type: string): Promise<string> {
  if (!utapi) throw new Error("UPLOADTHING_TOKEN غير مُعد");
  const res = await utapi.uploadFiles(new UTFile([new Uint8Array(data)], name, { type }));
  if (res.error || !res.data) throw new Error("تعذّر رفع الصورة: " + (res.error?.message ?? "خطأ غير معروف"));
  return res.data.ufsUrl;
}

/** يحفظ صورة مرفوعة ويرجع رابطها، أو null إذا لم تُرفع صورة */
export async function saveImage(file: FormDataEntryValue | null, folder: UploadFolder): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new Error("نوع الصورة غير مدعوم (JPG أو PNG أو WEBP فقط)");
  if (file.size > MAX_SIZE) throw new Error(`حجم الصورة أكبر من ${MAX_IMAGE_MB} ميغابايت`);
  const name = `${folder}-${randomUUID()}.${ext}`;
  const data = Buffer.from(await file.arrayBuffer());

  if (utapi) return uploadBuffer(data, name, file.type);

  const dir = path.join(UPLOAD_DIR, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), data);
  return `/api/uploads/${folder}/${name}`;
}

export async function deleteImage(url: string | null | undefined) {
  if (!url) return;
  if (isUploadThingUrl(url)) {
    const key = uploadThingKey(url);
    if (key && utapi) await utapi.deleteFiles(key).catch(() => {});
    return;
  }
  if (!url.startsWith("/api/uploads/")) return;
  const rel = url.replace("/api/uploads/", "");
  const full = path.join(UPLOAD_DIR, rel);
  if (!full.startsWith(UPLOAD_DIR)) return;
  await unlink(full).catch(() => {});
}
