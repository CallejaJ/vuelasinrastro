import type { NextRequest } from "next/server";
import { searchPlaces } from "@/lib/providers/places";

/** City and airport suggestions for the origin and destination fields. */
export async function GET(request: NextRequest) {
  const term = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const locale = request.nextUrl.searchParams.get("lang") === "es" ? "es" : "en";
  if (term.length < 2 || term.length > 40) return Response.json([]);
  try {
    return Response.json(await searchPlaces(term, locale));
  } catch (err) {
    console.error("[places] Autocomplete failed:", err);
    return Response.json([], { status: 502 });
  }
}
