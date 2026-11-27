import { NextResponse, type NextRequest } from "next/server";
import { runOnce } from "@/lib/scheduler";

/**
 * تشغيل المجدول من مهمة خارجية (مثل Vercel Cron أو cron-job.org) كل دقيقة.
 * يتطلب: Authorization: Bearer <CRON_SECRET>  أو  ?secret=<CRON_SECRET>
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const given = auth?.replace(/^Bearer\s+/i, "") ?? req.nextUrl.searchParams.get("secret");
  if (!secret || given !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const result = await runOnce(45_000);
  return NextResponse.json({ ok: true, sent: result.sent });
}

export const maxDuration = 60;
