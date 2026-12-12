import type { AlertRule, Offer, Verification } from "@/lib/domain/types";
import { STRINGS, type Lang } from "@/lib/strings";

type Verified = Extract<Verification, { status: "verified" }>;

/** Builds the Telegram message. When `verified` is set, it applies to the first offer. */
export function formatAlert(rule: AlertRule, offers: Offer[], verified: Verified | null, lang: Lang): string {
  const t = STRINGS[lang];
  const lines = [`✈️ <b>${escapeHtml(t.ruleSummary(rule.origin, rule.destination, rule.departDate ?? rule.month, rule.maxPriceEur))}</b>`, ""];
  offers.forEach((o, i) => {
    const isVerified = verified !== null && i === 0;
    const price = isVerified ? verified.priceEur : o.priceEur;
    const label = isVerified ? `✅ ${t.alertVerified}` : `⚠️ ${t.alertUnverified}`;
    const url = (isVerified && verified.url) || o.bookingUrl;
    // "Milán (MIL)" and "Ryanair" when the names are known; the bare codes otherwise.
    const city = o.destinationName?.city[lang];
    const destination = city ? `${city} (${o.destination})` : o.destination;
    const airline = (isVerified && verified.airline) || o.airlineName || o.airline;
    const route = `${o.origin} → ${destination} · ${o.departDate}${o.returnDate ? ` ↩ ${o.returnDate}` : ""}`;
    lines.push(`<b>${price} €</b> ${escapeHtml(route)}${airline ? ` · ${escapeHtml(airline)}` : ""}`);
    lines.push(`${label}${url ? ` · <a href="${escapeHtml(url)}">${t.alertOpen}</a>` : ""}`);
    lines.push("");
  });
  return lines.join("\n").trim();
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
