import { z } from "zod";
import type { Iata } from "./types";

const routeSchema = z.object({
  departure_airport_iata: z.string().nullable(),
  arrival_airport_iata: z.string().nullable(),
  transfers: z.number().nullable().optional(),
  codeshare: z.boolean().nullable().optional(),
});

/**
 * City codes (MIL rather than BGY) reachable without stops from any of the origin's airports,
 * as the fare cache names destinations by city.
 */
export function directDestinations(rawRoutes: unknown, originAirports: Iata[], airportsByCity: Map<Iata, Iata[]>): Iata[] {
  if (!Array.isArray(rawRoutes)) return [];
  const cityOf = new Map<Iata, Iata>();
  for (const [city, airports] of airportsByCity) for (const a of airports) cityOf.set(a, city);
  const from = new Set(originAirports);
  const destinations = new Set<Iata>();
  for (const item of rawRoutes) {
    const r = routeSchema.safeParse(item);
    if (!r.success || r.data.transfers !== 0 || r.data.codeshare) continue;
    const { departure_airport_iata: dep, arrival_airport_iata: arr } = r.data;
    if (!dep || !arr || !from.has(dep)) continue;
    // Airports missing from the flightable list are closed (Berlin TXL, SXF) or unknown.
    const city = cityOf.get(arr);
    if (!city) continue;
    if (!from.has(arr) && !originAirports.includes(city)) destinations.add(city);
  }
  return [...destinations].sort();
}
