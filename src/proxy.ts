import { NextResponse, type NextRequest } from "next/server";

// فحص سريع (تفاؤلي) لوجود جلسة. التحقق الحقيقي يتم في كل صفحة وإجراء عبر requireUser().
const PUBLIC_PATHS = ["/login", "/api/whatsapp/webhook", "/api/cron"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.has("pc_session")) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|manifest.webmanifest|.*\\.(?:png|svg|jpg|ico)$).*)"],
};
