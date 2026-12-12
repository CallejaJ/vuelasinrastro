import { env } from "@/lib/env";
import { madridDay } from "@/lib/domain/freshness";
import {
  cheapestPerDestinationAndDate,
  isWorthChecking,
  needsLiveCheck,
  offerFitsRule,
  offerMatchesRule,
  queriesForRule,
  queryKey,
} from "@/lib/domain/rules";
import type { AlertRule, FlightQuery, Offer, PlaceName, Verification } from "@/lib/domain/types";
import { placeNames } from "@/lib/providers/placeNames";
import { lastCheckedPrice, listRules, recordCheck, setRuleLastPrice, setRuleLiveCheckedOn } from "@/lib/db/repositories";
import { formatAlert } from "@/lib/notify/alertMessage";
import { sendTelegram } from "@/lib/notify/telegram";
import { searchOffers, verifyOffer } from "./prices";

/** Maximum offers per alert, so an "anywhere" rule does not flood the chat. */
const MAX_OFFERS_PER_ALERT = 3;

export interface CrawlReport {
  rules: number;
  /** Rules skipped because something failed while evaluating them; the rest still ran. */
  failedRules: number;
  queries: number;
  failedQueries: number;
  alerts: number;
  verifications: number;
}

interface RunContext {
  now: Date;
  today: string;
  offersByQuery: Map<string, Offer[] | null>;
  /** SerpApi searches this run may still spend. */
  budget: { left: number };
  report: CrawlReport;
}

/**
 * One crawler run: queries Travelpayouts once per distinct query, evaluates every active rule,
 * verifies each rule's best candidate while the SerpApi budget lasts, and sends Telegram alerts.
 * Exact-day rules with no cached fare get one live check a day instead.
 * Each rule is isolated: a provider or Telegram failure is logged and the run moves on.
 */
export async function runCrawl(now = new Date()): Promise<CrawlReport> {
  const rules = await listRules(true);
  const offersByQuery = await fetchAllQueries(rules.flatMap((r) => queriesForRule(r, now)));

  const report: CrawlReport = { rules: rules.length, failedRules: 0, queries: offersByQuery.size, failedQueries: 0, alerts: 0, verifications: 0 };
  const ctx: RunContext = { now, today: madridDay(now), offersByQuery, budget: { left: env().SERPAPI_CRAWL_PER_RUN }, report };

  for (const rule of rules) {
    try {
      await evaluateRule(rule, ctx);
    } catch (err) {
      report.failedRules++;
      console.error(`[crawl] Rule #${rule.id} (${rule.origin} → ${rule.destination ?? "*"}) failed:`, err);
    }
  }

  report.failedQueries = [...offersByQuery.values()].filter((r) => r === null).length;
  return report;
}

async function evaluateRule(rule: AlertRule, { now, today, offersByQuery, budget, report }: RunContext): Promise<void> {
  const offers = queriesForRule(rule, now).flatMap((q) => offersByQuery.get(queryKey(q)) ?? []);
  const [cheapest] = cheapestPerDestinationAndDate(offers.filter((o) => offerFitsRule(rule, o)));
  if (cheapest) {
    await setRuleLastPrice(rule.id, cheapest.priceEur, "travelpayouts");
  } else if (budget.left > 0 && needsLiveCheck(rule, today)) {
    if (await liveCheckDay(rule, today, report)) budget.left--;
    return;
  }

  const candidates = await newCandidates(rule, offers);
  if (candidates.length === 0) return;

  const [best, ...rest] = candidates;
  let verification: Verification = { status: "quota_exhausted", reason: "run_budget" };
  if (budget.left > 0) {
    try {
      verification = await verifyOffer(best, "crawl");
      if (verification.status !== "quota_exhausted") {
        budget.left--;
        report.verifications++;
      }
    } catch (err) {
      // A failed live check must not hide the alert: it goes out as "price not verified".
      console.error(`[crawl] Price check for rule #${rule.id} failed:`, err);
    }
  }

  const confirmed = verification.status === "verified" && verification.priceEur <= rule.maxPriceEur ? verification : null;
  const rejected = verification.status !== "quota_exhausted" && !confirmed;
  if (rejected) {
    // Google Flights does not confirm it: remember it so no more quota is spent on it.
    await recordCheck(rule.id, best, "rejected");
  }

  const shown = (rejected ? rest : candidates).slice(0, MAX_OFFERS_PER_ALERT);
  if (shown.length === 0) return;
  await sendTelegram(formatAlert(rule, shown, confirmed, env().ALERT_LANG));
  for (const offer of shown) {
    await recordCheck(rule.id, offer, confirmed && offer === best ? "verified" : "unverified");
  }
  report.alerts++;
}

/**
 * Asks Google Flights for an exact-day rule's route when the cache has nothing for that day.
 * Returns whether a SerpApi search was spent.
 */
async function liveCheckDay(rule: AlertRule, today: string, report: CrawlReport): Promise<boolean> {
  const probe: Offer = { origin: rule.origin, destination: rule.destination!, departDate: rule.departDate!, priceEur: 0 };
  const verification = await verifyOffer(probe, "crawl");
  if (verification.status === "quota_exhausted") return false;

  report.verifications++;
  await setRuleLiveCheckedOn(rule.id, today);
  if (verification.status !== "verified") return true;

  await setRuleLastPrice(rule.id, verification.priceEur, "serpapi");
  const names = await placeNames().catch(() => new Map<string, PlaceName>());
  const live: Offer = {
    ...probe,
    priceEur: verification.priceEur,
    airline: verification.airline,
    bookingUrl: verification.url,
    destinationName: names.get(probe.destination),
  };
  const worth = isWorthChecking(live.priceEur, await lastCheckedPrice(rule.id, live.destination, live.departDate));
  if (live.priceEur <= rule.maxPriceEur && worth) {
    await sendTelegram(formatAlert(rule, [live], verification, env().ALERT_LANG));
    await recordCheck(rule.id, live, "verified");
    report.alerts++;
  }
  return true;
}

/** Runs each distinct query once. null marks a query that failed. */
async function fetchAllQueries(queries: FlightQuery[]): Promise<Map<string, Offer[] | null>> {
  const unique = new Map(queries.map((q) => [queryKey(q), q]));
  const results = new Map<string, Offer[] | null>();
  for (const [key, q] of unique) {
    try {
      results.set(key, await searchOffers(q));
    } catch (err) {
      console.error(`[crawl] Query ${key} failed:`, err);
      results.set(key, null);
    }
  }
  return results;
}

async function newCandidates(rule: AlertRule, offers: Offer[]): Promise<Offer[]> {
  const matching = cheapestPerDestinationAndDate(offers.filter((o) => offerMatchesRule(rule, o)));
  const fresh: Offer[] = [];
  for (const offer of matching) {
    if (isWorthChecking(offer.priceEur, await lastCheckedPrice(rule.id, offer.destination, offer.departDate))) {
      fresh.push(offer);
    }
  }
  return fresh;
}
