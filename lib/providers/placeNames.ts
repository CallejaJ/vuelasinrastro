import { z } from "zod";
import type { Iata, PlaceName } from "@/lib/domain/types";

/**
 * Travelpayouts reference data (free, keyless) to show "Milán, Italia" instead of "MIL".
 * The files are ~2 MB each, too big for the fetch cache, so the built map is kept in memory.
 */
const BASE = "https://api.travelpayouts.com/data/es";
const TTL_MS = 24 * 60 * 60 * 1000;

const named = z.object({
  code: z.string(),
  name: z.string().nullable().optional(),
  name_translations: z.object({ en: z.string().optional() }).partial().nullable().optional(),
});
const city = named.extend({ country_code: z.string().nullable().optional() });
const airport = named.extend({ city_code: z.string().nullable().optional(), country_code: z.string().nullable().optional() });

function bilingual(item: z.infer<typeof named>): { es: string; en: string } | null {
  const es = item.name || item.name_translations?.en;
  const en = item.name_translations?.en || item.name;
  return es && en ? { es, en } : null;
}

function parseAll<T>(schema: z.ZodType<T>, raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });
}

/** Builds code → names for city codes (MIL) and airport codes (PMI), with the country. */
export function toPlaceNames(rawCities: unknown, rawAirports: unknown, rawCountries: unknown): Map<Iata, PlaceName> {
  const countries = new Map(parseAll(named, rawCountries).map((c) => [c.code, bilingual(c)]));
  const cities = new Map(parseAll(city, rawCities).map((c) => [c.code, c]));
  const names = new Map<Iata, PlaceName>();

  for (const c of cities.values()) {
    const cityName = bilingual(c);
    if (cityName) names.set(c.code, { city: cityName, country: countries.get(c.country_code ?? "") ?? null, airport: null });
  }
  for (const a of parseAll(airport, rawAirports)) {
    const parent = names.get(a.city_code ?? "");
    const airportName = a.name_translations?.en || a.name || null;
    if (parent) {
      // A city and its main airport often share the code (PMI): keep the city, add the airport.
      names.set(a.code, { ...parent, airport: airportName });
    } else if (!names.has(a.code)) {
      const own = bilingual(a);
      if (own) names.set(a.code, { city: own, country: countries.get(a.country_code ?? "") ?? null, airport: airportName });
    }
  }
  return names;
}

let memo: { at: number; names: Map<Iata, PlaceName> } | null = null;

export async function placeNames(): Promise<Map<Iata, PlaceName>> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.names;
  const [cities, airports, countries] = await Promise.all(
    ["cities", "airports", "countries"].map(async (file) => {
      const res = await fetch(`${BASE}/${file}.json`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Place names (${file}) answered ${res.status}`);
      return res.json();
    }),
  );
  memo = { at: Date.now(), names: toPlaceNames(cities, airports, countries) };
  return memo.names;
}
