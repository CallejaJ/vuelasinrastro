"use client";

import { deleteRuleAction, toggleRuleAction } from "@/app/actions";
import type { AlertRule } from "@/lib/domain/types";
import { useLang } from "@/lib/i18n";
import { TrashIcon } from "./icons";

export default function RulesList({ rules }: { rules: AlertRule[] }) {
  const { t, lang } = useLang();
  const whenFormat = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

  return (
    <section className="panel">
      <h2>{t("alertsTitle")}</h2>
      {rules.length === 0 ? (
        <p className="panel-sub">{t("noAlerts")}</p>
      ) : (
        <ul className="rule-list">
          {rules.map((rule) => (
            <li key={rule.id} className={rule.active ? "rule-row" : "rule-row paused"}>
              <span className="rule-text">
                {t("ruleSummary", rule.origin, rule.destination, rule.departDate ?? rule.month, rule.maxPriceEur)}
                <small>
                  {rule.oneWay ? t("oneWayShort") : t("roundTripShort")}
                  {rule.directOnly && ` · ${t("directShort")}`}
                </small>
                <small className="rule-last-price">
                  {rule.lastPrice
                    ? t("lastPrice", rule.lastPrice.priceEur, rule.lastPrice.source, whenFormat.format(new Date(rule.lastPrice.at)))
                    : t("noPriceYet")}
                </small>
              </span>
              <span className="row-actions">
                <form action={toggleRuleAction.bind(null, rule.id, !rule.active)}>
                  <button type="submit" className="secondary compact">
                    {rule.active ? t("pause") : t("activate")}
                  </button>
                </form>
                <form action={deleteRuleAction.bind(null, rule.id)}>
                  <button type="submit" className="icon" aria-label={t("remove")} title={t("remove")}>
                    <TrashIcon size={16} />
                  </button>
                </form>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
