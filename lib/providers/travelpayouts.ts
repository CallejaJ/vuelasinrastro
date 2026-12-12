import { z } from "zod";
import { env } from "@/lib/env";
import type { FlightQuery, Offer } from "@/lib/domain/types";
import { queryKey } from "@/lib/domain/rules";
import { readCache, writeCache } from "@/lib/db/repositories";
import { seenOnFromLink } from "@/lib/domain/freshness";
import { fetchWithRetry } from "@/lib/net/retry";

/**
 * Travelpayouts Data API (Aviasales): fares other users found in the last 48 hours.
 * The data is cached on their side, so reading it creates no demand at any airline.
 * https://support.travelpayouts.com/hc/en-us/articles/203956163
 */
const ENDPOINT = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates";
const BOOKING_BASE = "https://www.aviasales.com";

const ticketSchema = z.object({
  origin: z.string(),
  destination: z.string(),
  price: z.number(),
  airline: z.string().optional(),
  departure_at: z.string(),
  return_at: z.string().optional().nullable(),
  transfers: z.number().optional(),
  link: z.string().optional(),
});

const responseSchema = z.object({
  success: z.boolean(),
  data: z.array(ticketSchema).default([]),
  currency: z.string().optional(),
  error: z.string().optional().nullable(),
  // Not every response has it; when present it overrides the default cache lifetime.
  expires_at: z.string().optional(),
});

type Ticket = z.infer<typeof ticketSchema>;

export async function searchCachedPrices(query: FlightQuery): Promise<Offer[]> {
  const key = `tp:${queryKey(query)}`;
  const cached = await readCache<Ticket[]>(key);
  if (cached) return cached.map(toOffer);

  const { tickets, expiresAt } = await fetchPrices(query);
  await writeCache(key, tickets, expiresAt);
  return tickets.map(toOffer);
}

async function fetchPrices(query: FlightQuery): Promise<{ tickets: Ticket[]; expiresAt: Date }> {
  const params = new URLSearchParams({
    origin: query.origin,
    departure_at: query.departure,
    one_way: String(query.oneWay),
    direct: String(query.directOnly),
    currency: "eur",
    sorting: "price",
    // "Anywhere" searches return one row per destination; 1000 is the API maximum.
    limit: "1000",
    page: "1",
  });
  if (query.destination) params.set("destination", query.destination);
  // Without a destination, ask for one result per destination, which is what "anywhere" needs.
  else params.set("unique", "true");
  if (query.returnDate) params.set("return_at", query.returnDate);

  const res = await fetchWithRetry("Travelpayouts prices", `${ENDPOINT}?${params}`, {
    headers: { "X-Access-Token": env().TRAVELPAYOUTS_TOKEN, "Accept-Encoding": "gzip" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Travelpayouts returned ${res.status}: ${await res.text()}`);

  const body = responseSchema.parse(await res.json());
  if (!body.success) throw new Error(`Travelpayouts: ${body.error ?? "unknown error"}`);

  const fallback = new Date(Date.now() + env().TRAVELPAYOUTS_CACHE_MINUTES * 60_000);
  const fromApi = body.expires_at ? new Date(body.expires_at) : null;
  const expiresAt = fromApi && fromApi > new Date() ? fromApi : fallback;
  return { tickets: body.data, expiresAt };
}

function toOffer(t: Ticket): Offer {
  return {
    origin: t.origin,
    destination: t.destination,
    departDate: t.departure_at.slice(0, 10),
    returnDate: t.return_at ? t.return_at.slice(0, 10) : undefined,
    priceEur: t.price,
    airline: t.airline,
    transfers: t.transfers,
    bookingUrl: t.link ? `${BOOKING_BASE}${t.link}` : undefined,
    seenOn: t.link ? seenOnFromLink(t.link) : undefined,
  };
}
