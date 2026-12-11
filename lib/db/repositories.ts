import type { AlertRule, NewAlertRule, Offer, PriceSource } from "@/lib/domain/types";
import { db, type Sql } from "./client";

// ---------- Price history ----------

export async function savePriceSnapshots(source: "travelpayouts" | "serpapi", offers: Offer[]): Promise<void> {
  if (offers.length === 0) return;
  const rows = offers.map((o) => ({
    source,
    origin: o.origin,
    destination: o.destination,
    depart_date: o.departDate,
    return_date: o.returnDate ?? null,
    price_eur: o.priceEur,
    airline: o.airline ?? null,
    transfers: o.transfers ?? null,
    link: o.bookingUrl ?? null,
  }));
  await db()`INSERT INTO price_snapshots ${db()(rows)}`;
}

export interface PricePoint {
  day: string;
  minPriceEur: number;
}

/** Lowest observed price per day for a route over the last 60 days. */
export async function priceHistory(origin: string, destination: string): Promise<PricePoint[]> {
  const rows = await db()<{ day: string; min: string }[]>`
    SELECT to_char(observed_at::date, 'YYYY-MM-DD') AS day, MIN(price_eur) AS min
    FROM price_snapshots
    WHERE origin = ${origin} AND destination = ${destination}
      AND observed_at > now() - interval '60 days'
    GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ day: r.day, minPriceEur: Number(r.min) }));
}

// ---------- Provider cache ----------

export async function readCache<T>(key: string): Promise<T | null> {
  const [row] = await db()<{ payload: T }[]>`
    SELECT payload FROM provider_cache WHERE cache_key = ${key} AND expires_at > now()`;
  return row?.payload ?? null;
}

export async function writeCache(key: string, payload: unknown, expiresAt: Date): Promise<void> {
  await db()`
    INSERT INTO provider_cache (cache_key, payload, expires_at)
    VALUES (${key}, ${db().json(payload as never)}, ${expiresAt})
    ON CONFLICT (cache_key) DO UPDATE SET payload = EXCLUDED.payload, expires_at = EXCLUDED.expires_at`;
  await db()`DELETE FROM provider_cache WHERE expires_at < now() - interval '1 day'`;
}

// ---------- Alert rules ----------

interface RuleRow {
  id: number;
  origin: string;
  destination: string | null;
  month: string | null;
  depart_date: Date | string | null;
  max_price_eur: string;
  one_way: boolean;
  direct_only: boolean;
  active: boolean;
  last_price_eur: string | null;
  last_price_source: PriceSource | null;
  last_price_at: Date | null;
  last_live_check_on: Date | string | null;
}

/** postgres.js returns DATE columns as a Date at UTC midnight. */
const toIsoDate = (d: Date | string | null): string | null => (d === null ? null : typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));

const toRule = (r: RuleRow): AlertRule => ({
  id: r.id,
  origin: r.origin,
  destination: r.destination,
  month: r.month,
  departDate: toIsoDate(r.depart_date),
  maxPriceEur: Number(r.max_price_eur),
  oneWay: r.one_way,
  directOnly: r.direct_only,
  active: r.active,
  lastPrice:
    r.last_price_eur !== null && r.last_price_source && r.last_price_at
      ? { priceEur: Number(r.last_price_eur), source: r.last_price_source, at: r.last_price_at.toISOString() }
      : null,
  lastLiveCheckOn: toIsoDate(r.last_live_check_on),
});

export async function listRules(onlyActive = false): Promise<AlertRule[]> {
  const rows = onlyActive
    ? await db()<RuleRow[]>`SELECT * FROM alert_rules WHERE active ORDER BY id`
    : await db()<RuleRow[]>`SELECT * FROM alert_rules ORDER BY active DESC, id DESC`;
  return rows.map(toRule);
}

export async function createRule(rule: NewAlertRule): Promise<void> {
  await db()`
    INSERT INTO alert_rules (origin, destination, month, depart_date, max_price_eur, one_way, direct_only)
    VALUES (${rule.origin}, ${rule.destination}, ${rule.month}, ${rule.departDate}, ${rule.maxPriceEur}, ${rule.oneWay}, ${rule.directOnly})`;
}

export async function setRuleActive(id: number, active: boolean): Promise<void> {
  await db()`UPDATE alert_rules SET active = ${active} WHERE id = ${id}`;
}

export async function deleteRule(id: number): Promise<void> {
  await db()`DELETE FROM alert_rules WHERE id = ${id}`;
}

export async function setRuleLastPrice(id: number, priceEur: number, source: PriceSource): Promise<void> {
  await db()`
    UPDATE alert_rules SET last_price_eur = ${priceEur}, last_price_source = ${source}, last_price_at = now()
    WHERE id = ${id}`;
}

export async function setRuleLiveCheckedOn(id: number, day: string): Promise<void> {
  await db()`UPDATE alert_rules SET last_live_check_on = ${day} WHERE id = ${id}`;
}

// ---------- Handled offers ----------

export type CheckOutcome = "verified" | "unverified" | "rejected";

export async function lastCheckedPrice(ruleId: number, destination: string, departDate: string): Promise<number | null> {
  const [row] = await db()<{ price_eur: string }[]>`
    SELECT price_eur FROM offer_checks
    WHERE rule_id = ${ruleId} AND destination = ${destination} AND depart_date = ${departDate}
    ORDER BY checked_at DESC LIMIT 1`;
  return row ? Number(row.price_eur) : null;
}

export async function recordCheck(ruleId: number, offer: Offer, outcome: CheckOutcome): Promise<void> {
  await db()`
    INSERT INTO offer_checks (rule_id, destination, depart_date, price_eur, outcome)
    VALUES (${ruleId}, ${offer.destination}, ${offer.departDate}, ${offer.priceEur}, ${outcome})`;
}

// ---------- SerpApi quota ----------

export interface UsageCounts {
  usedToday: number;
  usedThisMonth: number;
}

// Days and months are counted in Madrid time. SerpApi resets its quota on the signup date,
// so the account API is also checked before spending.
async function countUsage(sql: Sql): Promise<UsageCounts> {
  const [row] = await sql<{ today: string; month: string }[]>`
    SELECT
      COUNT(*) FILTER (WHERE (used_at AT TIME ZONE 'Europe/Madrid')::date = (now() AT TIME ZONE 'Europe/Madrid')::date) AS today,
      COUNT(*) FILTER (WHERE date_trunc('month', used_at AT TIME ZONE 'Europe/Madrid') = date_trunc('month', now() AT TIME ZONE 'Europe/Madrid')) AS month
    FROM serpapi_usage
    WHERE used_at > now() - interval '32 days'`;
  return { usedToday: Number(row.today), usedThisMonth: Number(row.month) };
}

export function serpApiUsage(): Promise<UsageCounts> {
  return countUsage(db());
}

/**
 * Reserves one search atomically: it only inserts while quota is left.
 * An advisory lock serializes concurrent reservations from the dashboard and the crawler.
 */
export async function reserveSerpApiSearch(
  purpose: "manual" | "crawl",
  caps: { daily: number; monthly: number },
): Promise<boolean> {
  return db().begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext('serpapi_usage'))`;
    const used = await countUsage(tx as unknown as Sql);
    if (used.usedToday >= caps.daily || used.usedThisMonth >= caps.monthly) return false;
    await tx`INSERT INTO serpapi_usage (purpose) VALUES (${purpose})`;
    return true;
  });
}
