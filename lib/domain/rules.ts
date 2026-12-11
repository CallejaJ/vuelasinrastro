import type { AlertRule, FlightQuery, IsoDate, IsoMonth, Offer } from "./types";

/** An offer fits a rule when it flies the rule's route, on its day or in its month, ignoring the price. */
export function offerFitsRule(rule: AlertRule, offer: Offer): boolean {
  if (offer.origin !== rule.origin) return false;
  if (rule.destination && offer.destination !== rule.destination) return false;
  if (rule.departDate && offer.departDate !== rule.departDate) return false;
  if (rule.month && !offer.departDate.startsWith(rule.month)) return false;
  if (rule.directOnly && (offer.transfers ?? 0) > 0) return false;
  return true;
}

/** An offer matches when it fits the rule and costs no more than its maximum. */
export function offerMatchesRule(rule: AlertRule, offer: Offer): boolean {
  return offerFitsRule(rule, offer) && offer.priceEur <= rule.maxPriceEur;
}

/**
 * Data source queries needed to evaluate a rule: its exact day, its month, or without either
 * the current and next month.
 */
export function queriesForRule(rule: AlertRule, today: Date): FlightQuery[] {
  const departures = rule.departDate ? [rule.departDate] : rule.month ? [rule.month] : [monthOf(today, 0), monthOf(today, 1)];
  return departures.map((departure) => ({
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

/**
 * An exact-day rule with a destination gets one live Google Flights check a day when the cache
 * has no fare for it (small routes often have none months ahead).
 */
export function needsLiveCheck(rule: AlertRule, today: IsoDate): boolean {
  if (!rule.departDate || !rule.destination) return false;
  return rule.departDate >= today && rule.lastLiveCheckOn !== today;
}
