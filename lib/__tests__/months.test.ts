import { fallbackMonths, upcomingMonths } from "@/lib/domain/months";

describe("upcomingMonths", () => {
  it("starts at the current month and crosses the year boundary", () => {
    expect(upcomingMonths(new Date("2026-11-20T12:00:00Z"), 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("fallbackMonths", () => {
  const today = new Date("2026-12-11T12:00:00Z");
  it("skips the searched month, also when a single day was searched", () => {
    expect(fallbackMonths("2027-01", today)).toEqual(["2026-12", "2027-02", "2027-03"]);
    expect(fallbackMonths("2026-12-20", today)).toEqual(["2027-01", "2027-02", "2027-03"]);
  });
  it("returns the next months when the searched one is far ahead", () => {
    expect(fallbackMonths("2027-08", today)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
});
