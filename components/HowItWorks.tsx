"use client";

import { useLang } from "@/lib/i18n";

const STEPS = ["howStep1", "howStep2", "howStep3", "howStep4"] as const;
const LEGEND = [
  { key: "legendVerified", tone: "ok" },
  { key: "legendUnverified", tone: "warn" },
  { key: "legendDrop", tone: "muted" },
] as const;

/** Fills the search column until there are results: how the app works and what alert labels mean. */
export default function HowItWorks() {
  const { t } = useLang();

  return (
    <section className="panel how-it-works">
      <h2>{t("howTitle")}</h2>
      <ol className="how-steps">
        {STEPS.map((key, i) => (
          <li key={key}>
            <span className="how-step-num" aria-hidden="true">
              {i + 1}
            </span>
            <span>{t(key)}</span>
          </li>
        ))}
      </ol>
      <h3 className="how-legend-title">{t("legendTitle")}</h3>
      <ul className="how-legend">
        {LEGEND.map(({ key, tone }) => (
          <li key={key}>
            <span className={`how-dot ${tone}`} aria-hidden="true" />
            <span>{t(key)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
