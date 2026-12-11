import type { IsoMonth } from "./types";

/** The current month and the following ones, as "YYYY-MM", in UTC. */
export function upcomingMonths(today: Date, count: number): IsoMonth[] {
  const months: IsoMonth[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  return months;
}
