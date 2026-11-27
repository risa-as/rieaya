import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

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

/** يحفظ صورة مرفوعة ويرجع رابطها، أو null إذا لم تُرفع صورة */
export async function saveImage(file: FormDataEntryValue | null, folder: UploadFolder): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new Error("نوع الصورة غير مدعوم (JPG أو PNG أو WEBP فقط)");
  if (file.size > MAX_SIZE) throw new Error(`حجم الصورة أكبر من ${MAX_IMAGE_MB} ميغابايت`);
  const dir = path.join(UPLOAD_DIR, folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/api/uploads/${folder}/${name}`;
}

export async function deleteImage(url: string | null | undefined) {
  if (!url?.startsWith("/api/uploads/")) return;
  const rel = url.replace("/api/uploads/", "");
  const full = path.join(UPLOAD_DIR, rel);
  if (!full.startsWith(UPLOAD_DIR)) return;
  await unlink(full).catch(() => {});
}
