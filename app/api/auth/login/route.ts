import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, checkCredentials, createSessionToken, dashboardCredentials } from "@/lib/auth/session";

/** Delay after a wrong password, to slow down guessing. */
const FAILURE_DELAY_MS = 1000;

export async function POST(request: NextRequest) {
  const creds = dashboardCredentials();
  const form = await request.formData();
  const given = { user: String(form.get("user") ?? ""), password: String(form.get("password") ?? "") };

  if (!creds || !checkCredentials(given, creds)) {
    await new Promise((r) => setTimeout(r, FAILURE_DELAY_MS));
    return NextResponse.redirect(new URL("/?login=failed", request.url), 303);
  }

  const res = NextResponse.redirect(new URL("/", request.url), 303);
  res.cookies.set(SESSION_COOKIE, await createSessionToken(creds), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  return res;
}
