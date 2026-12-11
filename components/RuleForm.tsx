"use client";

import { useActionState, useState, useTransition } from "react";
import { createRuleAction, type RuleFormState } from "@/app/actions";
import { useLang } from "@/lib/i18n";
import ActionErrorAlert from "./ActionErrorAlert";
import AirportInput from "./AirportInput";
import Field from "./Field";
import { upcomingMonths } from "@/lib/domain/months";

export interface RuleDraft {
  origin: string;
  destination: string | null;
  month: string | null;
  departDate: string | null;
  maxPriceEur: number;
  oneWay: boolean;
  directOnly: boolean;
}

export const EMPTY_DRAFT: RuleDraft = {
  origin: "MAD",
  destination: null,
  month: null,
  departDate: null,
  maxPriceEur: 40,
  oneWay: true,
  directOnly: false,
};

/** Alert rule form. Changing its `key` from the parent refills it with another draft. */
export default function RuleForm({ draft }: { draft: RuleDraft }) {
  const { t, lang } = useLang();
  const months = upcomingMonths(new Date(), 12);
  const monthFormat = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" });
  const [state, action, pending] = useActionState<RuleFormState, FormData>(createRuleAction, { status: "idle" });
  const [exactDay, setExactDay] = useState(draft.departDate !== null);
  const today = new Date().toISOString().slice(0, 10);
  const [, startSave] = useTransition();

  // onSubmit instead of a form action: an action resets the form afterwards and the
  // "Exact day" switch would no longer match the date field.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSave(() => action(data));
  }

  return (
    <section className="panel" id="rule-form">
      <h2>{t("newAlertTitle")}</h2>
      <form onSubmit={submit}>
        <div className="field-pair">
          <Field label={t("origin")}>
            <AirportInput name="origin" defaultCode={draft.origin} required />
          </Field>
          <Field label={t("destinationAny")}>
            <AirportInput name="destination" defaultCode={draft.destination ?? ""} />
          </Field>
        </div>
        <div className="field-pair">
          {exactDay ? (
            <Field label={t("travelDay")}>
              <input type="date" name="departDate" required min={today} defaultValue={draft.departDate ?? ""} />
            </Field>
          ) : (
            <Field label={t("travelMonth")}>
              <select name="month" defaultValue={draft.month ?? ""}>
                <option value="">{t("anyMonth")}</option>
                {(draft.month && !months.includes(draft.month) ? [draft.month, ...months] : months).map((m) => (
                  <option key={m} value={m}>
                    {monthFormat.format(new Date(`${m}-01T12:00:00Z`))}
                  </option>
                ))}
              </select>
            </Field>
          )}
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
          <label className="switch">
            <input type="checkbox" checked={exactDay} onChange={(e) => setExactDay(e.target.checked)} /> {t("exactDay")}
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
