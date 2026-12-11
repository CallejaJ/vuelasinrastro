import type { AlertRule, FlightQuery, IsoMonth, Offer } from "./types";

/** An offer matches when it leaves from the rule's origin to an allowed destination, in its month, under its price. */
export function offerMatchesRule(rule: AlertRule, offer: Offer): boolean {
  if (offer.origin !== rule.origin) return false;
  if (rule.destination && offer.destination !== rule.destination) return false;
  if (rule.month && !offer.departDate.startsWith(rule.month)) return false;
  if (rule.directOnly && (offer.transfers ?? 0) > 0) return false;
  return offer.priceEur <= rule.maxPriceEur;
}

/** Data source queries needed to evaluate a rule. Without a month, the current and next month are checked. */
export function queriesForRule(rule: AlertRule, today: Date): FlightQuery[] {
  const months = rule.month ? [rule.month] : [monthOf(today, 0), monthOf(today, 1)];
  return months.map((departure) => ({
    origin: rule.origin,
    destination: rule.destination ?? undefined,
    departure,
    oneWay: rule.oneWay,
    directOnly: rule.directOnly,
  }));
}

/** Stable key used to share one query between rules and as a cache key. */
export function queryKey(q: FlightQuery): string {
  return [q.origin, q.destination ?? "*", q.departure, q.returnDate ?? "", q.oneWay ? "ow" : "rt", q.directOnly ? "d" : "any"].join("|");
}

/**
 * Avoids repeating alerts and price checks: an offer is handled again only when it is new
 * or at least 5% cheaper than the last time.
 */
export function isWorthChecking(priceEur: number, lastCheckedEur: number | null): boolean {
  if (lastCheckedEur === null) return true;
  return priceEur <= lastCheckedEur * 0.95;
}

/** Keeps the cheapest offer per destination and date, sorted from cheapest. */
export function cheapestPerDestinationAndDate(offers: Offer[]): Offer[] {
  const best = new Map<string, Offer>();
  for (const o of offers) {
    const key = `${o.destination}|${o.departDate}`;
    const current = best.get(key);
    if (!current || o.priceEur < current.priceEur) best.set(key, o);
  }
  return [...best.values()].sort((a, b) => a.priceEur - b.priceEur);
}

function monthOf(date: Date, offset: number): IsoMonth {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
  return d.toISOString().slice(0, 7);
}
