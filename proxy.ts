import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, dashboardCredentials, isAuthenticated } from "@/lib/auth/session";

/**
 * Guards everything that reads data or spends quota. The page itself renders for anyone,
 * but without a session it shows a locked, sample-filled dashboard (see app/page.tsx).
 * Server actions post to the page with a Next-Action header, so they are checked here too.
 */
export async function proxy(request: NextRequest) {
  if (!dashboardCredentials() && process.env.NODE_ENV === "production") {
    return new NextResponse("Set DASHBOARD_USER and DASHBOARD_PASSWORD", { status: 503 });
  }

  const { pathname } = request.nextUrl;
  // Login routes and the cron endpoint check their own credentials.
  if (pathname.startsWith("/api/auth/") || pathname.startsWith("/api/cron/")) return NextResponse.next();

  const needsSession = pathname.startsWith("/api/") || request.headers.has("next-action");
  if (needsSession && !(await isAuthenticated(request.cookies.get(SESSION_COOKIE)?.value))) {
    return new NextResponse("Authentication required", { status: 401 });
  }
  return NextResponse.next();
}

// Public assets stay open: browsers fetch the manifest and icons without credentials.
export const config = {
  matcher: "/((?!_next/static|_next/image|images/|favicon.svg|favicon.ico|apple-touch-icon.png|icon-192.png|icon-512.png|site.webmanifest|robots.txt).*)",
};
