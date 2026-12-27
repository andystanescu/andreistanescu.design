import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { installedExtensions } from "@/platform/extensions/installed";
import { extensionAdminRouteAvailable } from "@/platform/extensions/adminRoutes";
import { homepageDestinationAvailable } from "@/platform/extensions/homepageDestinations";
import { extensionPublicRouteExists } from "@/platform/extensions/publicSections";

// Proxy (formerly "middleware") defaults to the Node.js runtime as of
// Next 16, which is what verifySessionToken needs (node:crypto).
//
// Covers both the admin pages AND the /api/admin mutation routes — the
// route handlers themselves do not check auth, so this is the only gate.
export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/services/:path*", "/insights/:path*", "/about/cv"],
};

const PUBLIC_PATHS = new Set([
  "/admin/login",
  "/api/admin/login",
  "/api/admin/setup",
  "/api/admin/recover",
  "/api/admin/recovery-request",
  "/api/admin/reset",
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/about/cv" || pathname === "/about/cv/") {
    if (!db.prepare("SELECT 1 FROM settings WHERE key = 'about_cv_publication'").get()) {
      return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.next();
  }
  if (pathname === "/services" || pathname.startsWith("/services/") || pathname === "/insights" || pathname.startsWith("/insights/")) {
    const authenticatedPreview = pathname.startsWith("/insights/") && request.nextUrl.searchParams?.get("preview") === "1" && Boolean(verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value));
    if (!homepageDestinationAvailable(pathname, installedExtensions, db) || !extensionPublicRouteExists(db, installedExtensions, pathname, { authenticatedPreview })) {
      return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.next();
  }
  if (!extensionAdminRouteAvailable(db, installedExtensions, pathname)) return new NextResponse("Not found", { status: 404 });

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySessionToken(token)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}
