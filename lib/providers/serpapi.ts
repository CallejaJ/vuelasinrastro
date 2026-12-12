import { z } from "zod";
import { env } from "@/lib/env";
import type { IsoDate } from "@/lib/domain/types";
import { fetchWithRetry } from "@/lib/net/retry";

/**
 * SerpApi Google Flights: live price used to verify a candidate. Every call spends quota,
 * so this module only talks to the API; lib/services decides who may spend.
 * https://serpapi.com/google-flights-api
 */
const SEARCH_ENDPOINT = "https://serpapi.com/search.json";
const ACCOUNT_ENDPOINT = "https://serpapi.com/account.json";

const itinerarySchema = z.object({
  price: z.number().optional(),
  flights: z.array(z.object({ airline: z.string().optional() })).default([]),
});

const searchSchema = z.object({
  error: z.string().optional(),
  best_flights: z.array(itinerarySchema).default([]),
  other_flights: z.array(itinerarySchema).default([]),
  search_metadata: z.object({ google_flights_url: z.string().optional() }).optional(),
});

export interface LiveQuote {
  priceEur: number;
  airline?: string;
  url?: string;
}

export async function cheapestLiveFlight(params: {
  /** Airport code, or several joined by commas ("FCO,CIA"). */
  origin: string;
  /** Airport code, or several joined by commas. */
  destination: string;
  departDate: IsoDate;
  returnDate?: IsoDate;
}): Promise<LiveQuote | null> {
  const key = requireKey();
  const qs = new URLSearchParams({
    engine: "google_flights",
    departure_id: params.origin,
    arrival_id: params.destination,
    outbound_date: params.departDate,
    type: params.returnDate ? "1" : "2",
    currency: "EUR",
    hl: "es",
    gl: "es",
    adults: "1",
    api_key: key,
  });
  if (params.returnDate) qs.set("return_date", params.returnDate);

  // Only one retry: a connection reset can happen after SerpApi has already charged the search.
  const res = await fetchWithRetry("SerpApi search", `${SEARCH_ENDPOINT}?${qs}`, { cache: "no-store" }, { attempts: 2 });
  const body = searchSchema.parse(await res.json());
  // "No results" arrives as an error but is a valid answer: no flights that day.
  // SerpApi words it as "No results" or "hasn't returned any results".
  if (body.error && /no results|any results/i.test(body.error)) return null;
  if (!res.ok || body.error) throw new Error(`SerpApi: ${body.error ?? res.status}`);

  const priced = [...body.best_flights, ...body.other_flights].filter(
    (i): i is typeof i & { price: number } => typeof i.price === "number",
  );
  if (priced.length === 0) return null;
  const best = priced.reduce((a, b) => (b.price < a.price ? b : a));
  return {
    priceEur: best.price,
    airline: best.flights[0]?.airline,
    url: body.search_metadata?.google_flights_url,
  };
}

/** Searches left in the plan according to SerpApi. This call does not spend quota. */
export async function remainingPlanSearches(): Promise<number | null> {
  const key = env().SERPAPI_KEY;
  if (!key) return null;
  try {
    const res = await fetchWithRetry("SerpApi account", `${ACCOUNT_ENDPOINT}?api_key=${encodeURIComponent(key)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const body = z.object({ plan_searches_left: z.number() }).parse(await res.json());
    return body.plan_searches_left;
  } catch {
    return null;
  }
}

function requireKey(): string {
  const key = env().SERPAPI_KEY;
  if (!key) throw new Error("SERPAPI_KEY is not set");
  return key;
}
