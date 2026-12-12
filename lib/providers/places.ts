import { z } from "zod";
import type { Place } from "@/lib/domain/types";
import { fetchWithRetry } from "@/lib/net/retry";

/**
 * Travelpayouts places autocomplete: free and keyless. It only sees the typed city name,
 * never a route or a date, and is called from the server like every other provider.
 * https://support.travelpayouts.com/hc/en-us/articles/360002171891
 */
const ENDPOINT = "https://autocomplete.travelpayouts.com/places2";
const MAX_PLACES = 8;

const placeSchema = z.object({
  type: z.string(),
  code: z.string(),
  name: z.string().nullable().optional(),
  country_name: z.string().nullable().optional(),
  city_name: z.string().nullable().optional(),
});

/**
 * Keeps cities and airports with a valid IATA code, in the provider's relevance order,
 * except that an exact code match (typing "MAD" finds Madrid) always comes first.
 */
export function toPlaces(raw: unknown, term = ""): Place[] {
  const parsed = z.array(z.unknown()).safeParse(raw);
  if (!parsed.success) return [];
  const places: Place[] = [];
  for (const item of parsed.data) {
    const p = placeSchema.safeParse(item);
    if (!p.success || !/^[A-Z]{3}$/.test(p.data.code)) continue;
    if (p.data.type !== "city" && p.data.type !== "airport") continue;
    places.push({
      code: p.data.code,
      name: p.data.name ?? p.data.code,
      type: p.data.type,
      city: p.data.type === "airport" ? (p.data.city_name ?? null) : null,
      country: p.data.country_name ?? null,
    });
  }
  const code = term.trim().toUpperCase();
  const ranked = [...places.filter((p) => p.code === code), ...places.filter((p) => p.code !== code)];
  return ranked.slice(0, MAX_PLACES);
}

export async function searchPlaces(term: string, locale: "es" | "en"): Promise<Place[]> {
  const url = new URL(ENDPOINT);
  url.searchParams.set("term", term);
  url.searchParams.set("locale", locale);
  url.searchParams.append("types[]", "city");
  url.searchParams.append("types[]", "airport");
  const res = await fetchWithRetry("Travelpayouts places", url, { next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`Places autocomplete answered ${res.status}`);
  return toPlaces(await res.json(), term);
}
