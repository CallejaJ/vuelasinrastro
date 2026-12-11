import { daysSince, madridDay, seenOnFromLink } from "@/lib/domain/freshness";

describe("seenOnFromLink", () => {
  it("reads search_date from an Aviasales link", () => {
    expect(seenOnFromLink("/search/MAD1212NTE1?t=IB1&search_date=07122026&expected_price=46")).toBe("2026-12-07");
    expect(seenOnFromLink("/search/MAD1212NTE1?search_date=31012027")).toBe("2027-01-31");
  });
  it("returns undefined without a search_date", () => {
    expect(seenOnFromLink("/search/MAD1212NTE1?t=IB1")).toBeUndefined();
  });
});

describe("daysSince", () => {
  const today = new Date("2026-12-11T20:00:00Z");
  it("counts whole days and never goes negative", () => {
    expect(daysSince("2026-12-11", today)).toBe(0);
    expect(daysSince("2026-12-07", today)).toBe(4);
    expect(daysSince("2026-12-12", today)).toBe(0);
  });
});

describe("madridDay", () => {
  it("uses the Madrid calendar day, not UTC", () => {
    expect(madridDay(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-12");
    expect(madridDay(new Date("2026-12-11T12:00:00Z"))).toBe("2026-12-11");
  });
});
