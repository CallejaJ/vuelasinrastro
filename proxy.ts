import { NextResponse, type NextRequest } from "next/server";

/**
 * Basic auth for the whole dashboard. It is a personal app: without this,
 * anyone with the Vercel URL could spend the SerpApi quota.
 */
export function proxy(request: NextRequest) {
  const user = process.env.DASHBOARD_USER;
  const password = process.env.DASHBOARD_PASSWORD;
  if (!user || !password) {
    // Open locally without credentials; production refuses to serve until they are set.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("Set DASHBOARD_USER and DASHBOARD_PASSWORD", { status: 503 });
  }

  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && encoded && atob(encoded) === `${user}:${password}`) {
    return NextResponse.next();
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="flight-tracker", charset="UTF-8"' },
  });
}

// Public assets stay open: browsers fetch the manifest and icons without credentials.
export const config = {
  matcher: "/((?!_next/static|_next/image|images/|favicon.svg|favicon.ico|apple-touch-icon.png|icon-192.png|icon-512.png|site.webmanifest|robots.txt).*)",
};
