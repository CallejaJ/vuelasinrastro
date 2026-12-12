import type { Iata } from "@/lib/domain/types";
import { readCache, writeCache } from "@/lib/db/repositories";
import { directDestinations } from "@/lib/domain/routes";
import { fetchWithRetry } from "@/lib/net/retry";
import { cityAirports } from "./placeNames";

/**
 * Travelpayouts route list (free, keyless): every scheduled direct route by airport. It shows
 * destinations the fare cache misses because nobody searched them lately. The file is ~13 MB,
 * so only each origin's result is kept, in the provider cache for a week.
 */
const ENDPOINT = "https://api.travelpayouts.com/data/routes.json";
const CACHE_DAYS = 7;

export async function directDestinationsFrom(origin: Iata): Promise<Iata[]> {
  const key = `routes:${origin}`;
  const cached = await readCache<Iata[]>(key);
  if (cached) return cached;

  const airportsByCity = await cityAirports();
  const originAirports = [origin, ...(airportsByCity.get(origin) ?? [])];
  const res = await fetchWithRetry("Travelpayouts routes", ENDPOINT, { cache: "no-store" });
  if (!res.ok) throw new Error(`Routes data answered ${res.status}`);
  const destinations = directDestinations(await res.json(), originAirports, airportsByCity);
  await writeCache(key, destinations, new Date(Date.now() + CACHE_DAYS * 86_400_000));
  return destinations;
}
