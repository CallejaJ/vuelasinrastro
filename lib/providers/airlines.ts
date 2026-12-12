import { z } from "zod";
import { fetchWithRetry } from "@/lib/net/retry";

/** Travelpayouts reference data: every airline with its IATA code. Free and keyless. */
const ENDPOINT = "https://api.travelpayouts.com/data/en/airlines.json";

const airlineSchema = z.object({
  code: z.string().nullable(),
  name: z.string().nullable().optional(),
  name_translations: z.object({ en: z.string().optional() }).partial().nullable().optional(),
});

/** Builds a code → name map, preferring the plain name and falling back to the English one. */
export function toAirlineNames(raw: unknown): Map<string, string> {
  const names = new Map<string, string>();
  if (!Array.isArray(raw)) return names;
  for (const item of raw) {
    const a = airlineSchema.safeParse(item);
    if (!a.success || !a.data.code) continue;
    const name = a.data.name || a.data.name_translations?.en;
    if (name) names.set(a.data.code, name);
  }
  return names;
}

export async function airlineNames(): Promise<Map<string, string>> {
  // About 1,200 rows that rarely change: cache them for a week.
  const res = await fetchWithRetry("Travelpayouts airlines", ENDPOINT, { next: { revalidate: 7 * 86400 } });
  if (!res.ok) throw new Error(`Airlines data answered ${res.status}`);
  return toAirlineNames(await res.json());
}
