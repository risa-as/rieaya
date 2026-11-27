import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { UPLOAD_DIR } from "@/lib/uploads";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

// الصور خاصة: تُعرض فقط للمستخدمين المسجلين
export async function GET(_req: Request, ctx: RouteContext<"/api/uploads/[...path]">) {
  if (!(await getCurrentUser())) return new NextResponse("Unauthorized", { status: 401 });
  const { path: parts } = await ctx.params;
  const full = path.join(UPLOAD_DIR, ...parts);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await readFile(full);
    const ext = full.split(".").pop() ?? "";
    return new NextResponse(data, {
      headers: { "Content-Type": MIME[ext] ?? "application/octet-stream", "Cache-Control": "private, max-age=86400, immutable" },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
