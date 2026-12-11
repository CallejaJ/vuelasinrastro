import type { IsoDate } from "./types";

/**
 * Aviasales booking links carry the day the fare was found as `search_date=DDMMYYYY`.
 * Returns it as "YYYY-MM-DD", or undefined when the link has none.
 */
export function seenOnFromLink(link: string): IsoDate | undefined {
  const m = /[?&]search_date=(\d{2})(\d{2})(\d{4})(?:&|$)/.exec(link);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

/** Whole days between a past ISO date and today (UTC), never negative. */
export function daysSince(day: IsoDate, today: Date): number {
  const start = Date.parse(`${day}T00:00:00Z`);
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

/** Calendar day in Madrid, where quotas and "once a day" limits are counted. */
export function madridDay(now: Date): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
}
