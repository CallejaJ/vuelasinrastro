import { checkCredentials, createSessionToken, safeEqual, verifySessionToken } from "@/lib/auth/session";

const creds = { user: "jorge", password: "secret-password" };
const now = Date.UTC(2026, 11, 11);

describe("session tokens", () => {
  it("accepts a token it signed until it expires", async () => {
    const token = await createSessionToken(creds, now);
    expect(await verifySessionToken(token, creds, now + 1000)).toBe(true);
    expect(await verifySessionToken(token, creds, now + 31 * 24 * 3600 * 1000)).toBe(false);
  });

  it("rejects tampered tokens and tokens signed with another password", async () => {
    const token = await createSessionToken(creds, now);
    const [exp, sig] = token.split(".");
    expect(await verifySessionToken(`${Number(exp) + 1}.${sig}`, creds, now)).toBe(false);
    expect(await verifySessionToken(token, { ...creds, password: "changed" }, now)).toBe(false);
    expect(await verifySessionToken(undefined, creds, now)).toBe(false);
    expect(await verifySessionToken("garbage", creds, now)).toBe(false);
  });
});

describe("checkCredentials", () => {
  it("needs both user and password to match", () => {
    expect(checkCredentials(creds, creds)).toBe(true);
    expect(checkCredentials({ ...creds, user: "other" }, creds)).toBe(false);
    expect(checkCredentials({ ...creds, password: "secret-passwor" }, creds)).toBe(false);
  });

  it("compares strings of different length safely", () => {
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});
