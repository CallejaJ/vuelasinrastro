import { upcomingMonths } from "@/lib/domain/months";

describe("upcomingMonths", () => {
  it("starts at the current month and crosses the year boundary", () => {
    expect(upcomingMonths(new Date("2026-11-20T12:00:00Z"), 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
