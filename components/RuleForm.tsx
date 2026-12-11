"use client";

import { useActionState } from "react";
import { createRuleAction, type RuleFormState } from "@/app/actions";
import { useLang } from "@/lib/i18n";
import ActionErrorAlert from "./ActionErrorAlert";
import Field from "./Field";

export interface RuleDraft {
  origin: string;
  destination: string | null;
  month: string | null;
  maxPriceEur: number;
  oneWay: boolean;
  directOnly: boolean;
}

export const EMPTY_DRAFT: RuleDraft = {
  origin: "MAD",
  destination: null,
  month: null,
  maxPriceEur: 40,
  oneWay: true,
  directOnly: false,
};

/** Alert rule form. Changing its `key` from the parent refills it with another draft. */
export default function RuleForm({ draft }: { draft: RuleDraft }) {
  const { t } = useLang();
  const [state, action, pending] = useActionState<RuleFormState, FormData>(createRuleAction, { status: "idle" });

  return (
    <section className="panel" id="rule-form">
      <h2>{t("newAlertTitle")}</h2>
      <form action={action}>
        <div className="field-pair">
          <Field label={t("origin")}>
            <input type="text" name="origin" defaultValue={draft.origin} required maxLength={3} className="iata" />
          </Field>
          <Field label={t("destinationAny")}>
            <input type="text" name="destination" defaultValue={draft.destination ?? ""} maxLength={3} className="iata" />
          </Field>
        </div>
        <div className="field-pair">
          <Field label={t("monthAny")}>
            <input type="month" name="month" defaultValue={draft.month ?? ""} />
          </Field>
          <Field label={t("maxPrice")}>
            <input type="number" name="maxPriceEur" min={1} step={1} defaultValue={draft.maxPriceEur} required />
          </Field>
        </div>
        <div className="switch-row">
          <label className="switch">
            <input type="checkbox" name="oneWay" defaultChecked={draft.oneWay} /> {t("oneWay")}
          </label>
          <label className="switch">
            <input type="checkbox" name="directOnly" defaultChecked={draft.directOnly} /> {t("directOnly")}
          </label>
        </div>
        <div className="actions">
          <button type="submit" className="primary" disabled={pending}>
            <span className="btn-content">{pending ? t("saving") : t("createAlert")}</span>
          </button>
          {state.status === "error" && <ActionErrorAlert error={state} />}
          {state.status === "ok" && <p className="form-ok">{t("ruleCreated")}</p>}
        </div>
      </form>
    </section>
  );
}
