"use client";

import type { QuotaStatus } from "@/lib/domain/types";
import { useLang } from "@/lib/i18n";

export default function QuotaCard({ quota }: { quota: QuotaStatus }) {
  const { t } = useLang();

  return (
    <section className="panel">
      <h2>{t("quotaTitle")}</h2>
      <div className="stats">
        <Meter label={t("today")} used={quota.usedToday} cap={quota.dailyCap} />
        <Meter label={t("thisMonth")} used={quota.usedThisMonth} cap={quota.monthlyCap} />
      </div>
      <p className="hint">
        {quota.providerRemaining === null ? t("providerUnknown") : t("providerRemaining", quota.providerRemaining)}
      </p>
    </section>
  );
}

function Meter({ label, used, cap }: { label: string; used: number; cap: number }) {
  const { t } = useLang();
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {Math.max(cap - used, 0)} <small>{t("freeOf", cap)}</small>
      </span>
      <span className="meter">
        <span style={{ width: `${Math.min((used / cap) * 100, 100)}%` }} />
      </span>
    </div>
  );
}
