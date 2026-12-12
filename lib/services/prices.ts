import { env } from "@/lib/env";
import { canSpendSearch } from "@/lib/domain/quota";
import type { FlightQuery, Iata, Offer, QuotaStatus, UnpricedDestination, Verification } from "@/lib/domain/types";
import { reserveSerpApiSearch, savePriceSnapshots, serpApiUsage } from "@/lib/db/repositories";
import { cheapestLiveFlight, remainingPlanSearches } from "@/lib/providers/serpapi";
import { searchCachedPrices } from "@/lib/providers/travelpayouts";
import { airlineNames } from "@/lib/providers/airlines";
import { cityAirports, googleFlightsIds, placeNames } from "@/lib/providers/placeNames";
import { directDestinationsFrom } from "@/lib/providers/routes";

/** Searches cached fares (free, no effect on demand) and stores them in the price history. */
export async function searchOffers(query: FlightQuery): Promise<Offer[]> {
  const offers = await searchCachedPrices(query);
  await savePriceSnapshots("travelpayouts", offers);
  const [airlines, places] = await Promise.all([withFallback(airlineNames(), "airline"), withFallback(placeNames(), "place")]);
  return offers
    .map((o) => ({
      ...o,
      airlineName: o.airline ? airlines.get(o.airline) : undefined,
      destinationName: places.get(o.destination),
    }))
    .sort((a, b) => a.priceEur - b.priceEur);
}

/**
 * Direct destinations from an origin that the search did not price, so an "anywhere" search
 * shows every route and not only those somebody searched lately. Best effort: empty on failure.
 */
export async function unpricedDirectDestinations(origin: Iata, priced: Offer[]): Promise<UnpricedDestination[]> {
  try {
    const seen = new Set(priced.map((o) => o.destination));
    const [codes, names] = await Promise.all([directDestinationsFrom(origin), withFallback(placeNames(), "place")]);
    return codes
      .filter((code) => !seen.has(code))
      .map((code) => ({ code, name: names.get(code) }))
      .sort((a, b) => (a.name?.city.es ?? a.code).localeCompare(b.name?.city.es ?? b.code, "es"));
  } catch (err) {
    console.error("[prices] Direct routes unavailable:", err);
    return [];
  }
}

/** Names are cosmetic: if reference data is unavailable, results show the codes. */
async function withFallback<V>(names: Promise<Map<string, V>>, kind: string): Promise<Map<string, V>> {
  try {
    return await names;
  } catch (err) {
    console.error(`[prices] ${kind} names unavailable:`, err);
    return new Map();
  }
}

export async function quotaStatus(): Promise<QuotaStatus> {
  const [usage, providerRemaining] = await Promise.all([serpApiUsage(), remainingPlanSearches()]);
  return {
    ...usage,
    dailyCap: env().SERPAPI_DAILY_CAP,
    monthlyCap: env().SERPAPI_MONTHLY_CAP,
    providerRemaining,
  };
}

/**
 * Checks an offer's real price on Google Flights, only while free quota is left.
 * Quota is checked twice: against SerpApi's account API and by reserving a row in our database,
 * which is what prevents overspending when the dashboard and the crawler run at the same time.
 */
export async function verifyOffer(offer: Offer, purpose: "manual" | "crawl"): Promise<Verification> {
  if (!env().SERPAPI_KEY) return { status: "quota_exhausted", reason: "not_configured" };

  const decision = canSpendSearch(await quotaStatus());
  if (!decision.allowed) return { status: "quota_exhausted", reason: decision.reason };

  const reserved = await reserveSerpApiSearch(purpose, {
    daily: env().SERPAPI_DAILY_CAP,
    monthly: env().SERPAPI_MONTHLY_CAP,
  });
  if (!reserved) return { status: "quota_exhausted", reason: "daily_cap" };

  // Cached fares often use city codes (ROM); Google Flights needs the airports (FCO,CIA).
  const airports = await withFallback(cityAirports(), "airport");
  const quote = await cheapestLiveFlight({
    ...offer,
    origin: googleFlightsIds(offer.origin, airports),
    destination: googleFlightsIds(offer.destination, airports),
  });
  if (!quote) return { status: "no_flights" };

  await savePriceSnapshots("serpapi", [{ ...offer, priceEur: quote.priceEur, airline: quote.airline, bookingUrl: quote.url }]);
  return { status: "verified", ...quote };
}
