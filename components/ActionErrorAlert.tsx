"use client";

import type { ActionError } from "@/app/actions";
import { useLang } from "@/lib/i18n";

/** Shows a server action error translated, followed by its technical detail. */
export default function ActionErrorAlert({ error }: { error: ActionError }) {
  const { t } = useLang();
  const lead = error.code === "invalid_input" ? t("errorInvalidInput") : t("errorProvider");
  return (
    <div className="alert error" role="alert">
      <span>
        {lead} {error.detail}
      </span>
    </div>
  );
}
