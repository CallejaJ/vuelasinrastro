import type { QuotaBlockReason, QuotaStatus } from "./types";

export type QuotaDecision = { allowed: true } | { allowed: false; reason: QuotaBlockReason };

/** Decides whether one more SerpApi search fits in the free plan. */
export function canSpendSearch(q: QuotaStatus): QuotaDecision {
  if (q.usedThisMonth >= q.monthlyCap) return { allowed: false, reason: "monthly_cap" };
  if (q.usedToday >= q.dailyCap) return { allowed: false, reason: "daily_cap" };
  if (q.providerRemaining !== null && q.providerRemaining <= 0) return { allowed: false, reason: "provider_empty" };
  return { allowed: true };
}
