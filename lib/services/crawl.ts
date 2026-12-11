import { env } from "@/lib/env";
import { cheapestPerDestinationAndDate, isWorthChecking, offerMatchesRule, queriesForRule, queryKey } from "@/lib/domain/rules";
import type { AlertRule, FlightQuery, Offer, Verification } from "@/lib/domain/types";
import { lastCheckedPrice, listRules, recordCheck } from "@/lib/db/repositories";
import { formatAlert } from "@/lib/notify/alertMessage";
import { sendTelegram } from "@/lib/notify/telegram";
import { searchOffers, verifyOffer } from "./prices";

/** Maximum offers per alert, so an "anywhere" rule does not flood the chat. */
const MAX_OFFERS_PER_ALERT = 3;

export interface CrawlReport {
  rules: number;
  queries: number;
  failedQueries: number;
  alerts: number;
  verifications: number;
}

/**
 * One crawler run: queries Travelpayouts once per distinct query, evaluates every active rule,
 * verifies each rule's best candidate while the SerpApi budget lasts, and sends Telegram alerts.
 */
export async function runCrawl(now = new Date()): Promise<CrawlReport> {
  const rules = await listRules(true);
  const offersByQuery = await fetchAllQueries(rules.flatMap((r) => queriesForRule(r, now)));

  const report: CrawlReport = { rules: rules.length, queries: offersByQuery.size, failedQueries: 0, alerts: 0, verifications: 0 };
  let verificationBudget = env().SERPAPI_CRAWL_PER_RUN;

  for (const rule of rules) {
    const offers = queriesForRule(rule, now).flatMap((q) => offersByQuery.get(queryKey(q)) ?? []);
    const candidates = await newCandidates(rule, offers);
    if (candidates.length === 0) continue;

    const [best, ...rest] = candidates;
    let verification: Verification = { status: "quota_exhausted", reason: "run_budget" };
    if (verificationBudget > 0) {
      verification = await verifyOffer(best, "crawl");
      if (verification.status !== "quota_exhausted") {
        verificationBudget--;
        report.verifications++;
      }
    }

    const confirmed = verification.status === "verified" && verification.priceEur <= rule.maxPriceEur ? verification : null;
    const rejected = verification.status !== "quota_exhausted" && !confirmed;
    if (rejected) {
      // Google Flights does not confirm it: remember it so no more quota is spent on it.
      await recordCheck(rule.id, best, "rejected");
    }

    const shown = (rejected ? rest : candidates).slice(0, MAX_OFFERS_PER_ALERT);
    if (shown.length === 0) continue;
    await sendTelegram(formatAlert(rule, shown, confirmed, env().ALERT_LANG));
    for (const offer of shown) {
      await recordCheck(rule.id, offer, confirmed && offer === best ? "verified" : "unverified");
    }
    report.alerts++;
  }

  report.failedQueries = [...offersByQuery.values()].filter((r) => r === null).length;
  return report;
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
