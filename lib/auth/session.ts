// Signed session cookie for the dashboard login. Uses Web Crypto so it runs in the proxy and in Node.

export const SESSION_COOKIE = "vsr_session";
/** Session lifetime: 30 days. */
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

export interface Credentials {
  user: string;
  password: string;
}

const encoder = new TextEncoder();

/** The key derives from the password, so changing the password signs everyone out. */
async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Buffer.from(sig).toString("base64url");
}

/** Constant-time comparison, so a wrong guess takes as long as a nearly right one. */
export function safeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function checkCredentials(given: Credentials, expected: Credentials): boolean {
  // Evaluate both so the response time does not reveal which one was wrong.
  const userOk = safeEqual(given.user, expected.user);
  const passwordOk = safeEqual(given.password, expected.password);
  return userOk && passwordOk;
}

export async function createSessionToken(creds: Credentials, now = Date.now()): Promise<string> {
  const expires = now + SESSION_MAX_AGE_S * 1000;
  return `${expires}.${await hmac(creds.password, `${creds.user}:${expires}`)}`;
}

export async function verifySessionToken(token: string | undefined, creds: Credentials, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const [expiresRaw, sig] = token.split(".");
  const expires = Number(expiresRaw);
  if (!sig || !Number.isFinite(expires) || expires <= now) return false;
  return safeEqual(sig, await hmac(creds.password, `${creds.user}:${expires}`));
}

/** Dashboard credentials from the environment, or null when they are not configured. */
export function dashboardCredentials(): Credentials | null {
  const user = process.env.DASHBOARD_USER;
  const password = process.env.DASHBOARD_PASSWORD;
  return user && password ? { user, password } : null;
}

/** True with a valid session cookie, or locally when no credentials are configured. */
export async function isAuthenticated(token: string | undefined): Promise<boolean> {
  const creds = dashboardCredentials();
  if (!creds) return process.env.NODE_ENV !== "production";
  return verifySessionToken(token, creds);
}
