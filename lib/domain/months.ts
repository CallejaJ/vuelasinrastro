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

/** Months to try when a search finds nothing: the next few, without the one already searched. */
export function fallbackMonths(departure: string, today: Date, count = 3): IsoMonth[] {
  const searched = departure.slice(0, 7);
  return upcomingMonths(today, count + 1)
    .filter((m) => m !== searched)
    .slice(0, count);
}
