"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { searchOffers, unpricedDirectDestinations, verifyOffer } from "@/lib/services/prices";
import type { Offer, UnpricedDestination, Verification } from "@/lib/domain/types";
import { fallbackMonths } from "@/lib/domain/months";
import { createRule, deleteRule, setRuleActive } from "@/lib/db/repositories";

const iata = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "3-letter IATA code");
const optionalIata = z.preprocess((v) => (v === "" ? undefined : v), iata.optional());
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const isoMonth = z.string().regex(/^\d{4}-\d{2}$/, "YYYY-MM");
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

/** Errors carry a code the UI translates, plus a technical detail in English. */
export type ActionError = { status: "error"; code: "invalid_input" | "provider_error"; detail: string };

export type SearchState =
  | { status: "idle" }
  | ActionError
  | {
      status: "ok";
      offers: Offer[];
      origin: string;
      /** The searched month (YYYY-MM) or day (YYYY-MM-DD). */
      searched: string;
      oneWay: boolean;
      directOnly: boolean;
      exactDay: boolean;
      fromOtherDates?: boolean;
      /** "Anywhere" searches: direct destinations with no recent cached fare. */
      unpriced: UnpricedDestination[];
    };

const searchSchema = z.object({
  origin: iata,
  destination: optionalIata,
  departure: z.union([isoDate, isoMonth]),
  oneWay: checkbox,
  directOnly: checkbox,
});

export async function searchAction(_prev: SearchState, form: FormData): Promise<SearchState> {
  const parsed = searchSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const query = parsed.data;
    const exactDay = query.departure.length === 10;
    const base = { status: "ok" as const, origin: query.origin, searched: query.departure, oneWay: query.oneWay, directOnly: query.directOnly, exactDay };
    // The provider can round a day to nearby dates: an exact-day search shows only that day.
    let offers = (await searchOffers(query)).filter((o) => !exactDay || o.departDate === query.departure);
    let fromOtherDates = false;
    if (offers.length === 0) {
      // Cached data is sparse on small routes: try the day's month, then the next months, and say so.
      const months = [...(exactDay ? [query.departure.slice(0, 7)] : []), ...fallbackMonths(query.departure, new Date())];
      const nearby: Offer[] = [];
      for (const month of months) {
        nearby.push(...(await searchOffers({ ...query, departure: month })));
      }
      offers = nearby.sort((x, y) => x.priceEur - y.priceEur);
      fromOtherDates = offers.length > 0;
    }
    const unpriced = query.destination ? [] : await unpricedDirectDestinations(query.origin, offers);
    return { ...base, offers, fromOtherDates, unpriced };
  } catch (err) {
    return providerError(err);
  }
}

const offerSchema = z.object({
  origin: iata,
  destination: iata,
  departDate: isoDate,
  returnDate: isoDate.optional(),
  priceEur: z.number().positive(),
});

export async function verifyAction(offer: Offer): Promise<Verification | ActionError> {
  const parsed = offerSchema.safeParse(offer);
  if (!parsed.success) return invalid(parsed.error);
  try {
    return await verifyOffer(parsed.data, "manual");
  } catch (err) {
    return providerError(err);
  } finally {
    refresh(); // the remaining quota changed
  }
}

const routeCheckSchema = z.object({ origin: iata, destination: iata, departDate: isoDate });

/** Live price for a direct route that has no cached fare (one SerpApi search). */
export async function checkRouteAction(origin: string, destination: string, departDate: string): Promise<Verification | ActionError> {
  const parsed = routeCheckSchema.safeParse({ origin, destination, departDate });
  if (!parsed.success) return invalid(parsed.error);
  try {
    return await verifyOffer({ ...parsed.data, priceEur: 0 }, "manual");
  } catch (err) {
    return providerError(err);
  } finally {
    refresh(); // the remaining quota changed
  }
}

export type RuleFormState = { status: "idle" } | ActionError | { status: "ok" };

const ruleSchema = z.object({
  origin: iata,
  destination: optionalIata,
  month: z.preprocess((v) => (v === "" ? undefined : v), isoMonth.optional()),
  departDate: z.preprocess((v) => (v === "" ? undefined : v), isoDate.optional()),
  maxPriceEur: z.coerce.number().positive("must be greater than 0"),
  oneWay: checkbox,
  directOnly: checkbox,
});

export async function createRuleAction(_prev: RuleFormState, form: FormData): Promise<RuleFormState> {
  const parsed = ruleSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { destination, month, departDate, ...rest } = parsed.data;
  // An exact day wins over a month.
  await createRule({ ...rest, destination: destination ?? null, month: departDate ? null : (month ?? null), departDate: departDate ?? null });
  refresh();
  return { status: "ok" };
}

export async function toggleRuleAction(id: number, active: boolean): Promise<void> {
  await setRuleActive(z.number().int().parse(id), active);
  refresh();
}

export async function deleteRuleAction(id: number): Promise<void> {
  await deleteRule(z.number().int().parse(id));
  refresh();
}

function invalid(error: z.ZodError): ActionError {
  const detail = error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  return { status: "error", code: "invalid_input", detail };
}

function providerError(err: unknown): ActionError {
  console.error(err);
  return { status: "error", code: "provider_error", detail: err instanceof Error ? err.message : String(err) };
}
