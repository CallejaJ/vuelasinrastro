"use client";

import { useLang } from "@/lib/i18n";
import type { Key } from "@/lib/strings";

/** Stands in for a sidebar panel whose data could not be loaded. */
export default function DatabaseErrorPanel({ title }: { title: Key }) {
  const { t } = useLang();
  return (
    <section className="panel">
      <h2>{t(title)}</h2>
      <div className="alert error" role="alert">
        <span>{t("errorDatabase")}</span>
      </div>
    </section>
  );
}
