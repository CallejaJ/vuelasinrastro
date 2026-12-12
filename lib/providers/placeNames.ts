import { z } from "zod";
import type { Iata, PlaceName } from "@/lib/domain/types";
import { fetchWithRetry } from "@/lib/net/retry";

/**
 * Travelpayouts reference data (free, keyless): "Milán, Italia" instead of "MIL", and the airports
 * behind a city code for Google Flights.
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
const airport = named.extend({
  city_code: z.string().nullable().optional(),
  country_code: z.string().nullable().optional(),
  iata_type: z.string().nullable().optional(),
  flightable: z.boolean().nullable().optional(),
});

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

/**
 * Airports with scheduled flights per city code (ROM → FCO, CIA). Google Flights needs airports,
 * while cached fares often use city codes.
 */
export function toCityAirports(rawAirports: unknown): Map<Iata, Iata[]> {
  const byCity = new Map<Iata, Iata[]>();
  for (const a of parseAll(airport, rawAirports)) {
    if (!a.city_code || a.iata_type !== "airport" || a.flightable === false) continue;
    byCity.set(a.city_code, [...(byCity.get(a.city_code) ?? []), a.code]);
  }
  return byCity;
}

interface Reference {
  at: number;
  names: Map<Iata, PlaceName>;
  airportsByCity: Map<Iata, Iata[]>;
}

let memo: Reference | null = null;

export async function placeNames(): Promise<Map<Iata, PlaceName>> {
  return (await reference()).names;
}

export async function cityAirports(): Promise<Map<Iata, Iata[]>> {
  return (await reference()).airportsByCity;
}

async function reference(): Promise<Reference> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo;
  const [cities, airports, countries] = await Promise.all(
    ["cities", "airports", "countries"].map(async (file) => {
      const res = await fetchWithRetry(`Travelpayouts ${file}`, `${BASE}/${file}.json`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Place names (${file}) answered ${res.status}`);
      return res.json();
    }),
  );
  memo = { at: Date.now(), names: toPlaceNames(cities, airports, countries), airportsByCity: toCityAirports(airports) };
  return memo;
}

/** Google Flights ids for a code: a city's airports joined by commas, or the code itself. */
export function googleFlightsIds(code: Iata, airportsByCity: Map<Iata, Iata[]>): string {
  const airports = airportsByCity.get(code);
  return airports && airports.length > 0 && !airports.includes(code) ? airports.join(",") : code;
}
