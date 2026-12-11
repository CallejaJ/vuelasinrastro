import { env } from "@/lib/env";
import { canSpendSearch } from "@/lib/domain/quota";
import type { FlightQuery, Offer, QuotaStatus, Verification } from "@/lib/domain/types";
import { reserveSerpApiSearch, savePriceSnapshots, serpApiUsage } from "@/lib/db/repositories";
import { cheapestLiveFlight, remainingPlanSearches } from "@/lib/providers/serpapi";
import { searchCachedPrices } from "@/lib/providers/travelpayouts";
import { airlineNames } from "@/lib/providers/airlines";

/** Searches cached fares (free, no effect on demand) and stores them in the price history. */
export async function searchOffers(query: FlightQuery): Promise<Offer[]> {
  const offers = await searchCachedPrices(query);
  await savePriceSnapshots("travelpayouts", offers);
  const names = await airlineNames().catch((err) => {
    // Names are cosmetic: show the codes if the reference data is unavailable.
    console.error("[prices] Airline names unavailable:", err);
    return new Map<string, string>();
  });
  return offers
    .map((o) => (o.airline && names.has(o.airline) ? { ...o, airlineName: names.get(o.airline) } : o))
    .sort((a, b) => a.priceEur - b.priceEur);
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

  const quote = await cheapestLiveFlight(offer);
  if (!quote) return { status: "no_flights" };

  await savePriceSnapshots("serpapi", [{ ...offer, priceEur: quote.priceEur, airline: quote.airline, bookingUrl: quote.url }]);
  return { status: "verified", ...quote };
}
