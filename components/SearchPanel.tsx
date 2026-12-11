"use client";

import { useActionState, useState, useTransition } from "react";
import { searchAction, verifyAction, type ActionError, type SearchState } from "@/app/actions";
import { daysSince } from "@/lib/domain/freshness";
import type { Offer, Verification } from "@/lib/domain/types";
import { useLang } from "@/lib/i18n";
import ActionErrorAlert from "./ActionErrorAlert";
import AirportInput from "./AirportInput";
import Field from "./Field";
import HowItWorks from "./HowItWorks";
import type { RuleDraft } from "./RuleForm";

export default function SearchPanel({ onCreateRule }: { onCreateRule: (draft: RuleDraft) => void }) {
  const { t } = useLang();
  const [state, action, pending] = useActionState<SearchState, FormData>(searchAction, { status: "idle" });
  const [exactDay, setExactDay] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
    <section className="panel">
      <h2>{t("searchTitle")}</h2>
      <p className="panel-sub">{t("searchSub")}</p>
      <form action={action}>
        <div className="field-row">
          <Field label={t("origin")}>
            <AirportInput name="origin" defaultCode="MAD" required />
          </Field>
          <Field label={t("destinationAny")}>
            <AirportInput name="destination" />
          </Field>
          <Field label={t("departure")}>
            {exactDay ? (
              <input key="day" type="date" name="departure" required min={today} defaultValue={today} />
            ) : (
              <input key="month" type="month" name="departure" required min={today.slice(0, 7)} defaultValue={today.slice(0, 7)} />
            )}
          </Field>
        </div>
        <div className="switch-row">
          <label className="switch">
            <input type="checkbox" name="oneWay" defaultChecked /> {t("oneWay")}
          </label>
          <label className="switch">
            <input type="checkbox" name="directOnly" /> {t("directOnly")}
          </label>
          <label className="switch">
            <input type="checkbox" checked={exactDay} onChange={(e) => setExactDay(e.target.checked)} /> {t("exactDay")}
          </label>
        </div>
        <div className="actions">
          <button type="submit" className="primary" disabled={pending}>
            <span className="btn-content">{pending ? t("searching") : t("search")}</span>
          </button>
          {state.status === "error" && <ActionErrorAlert error={state} />}
        </div>
      </form>

      {state.status === "ok" && (
        <Results
          offers={state.offers}
          fromOtherMonths={state.fromOtherMonths ?? false}
          onCreateRule={(o) =>
            onCreateRule({
              origin: o.origin,
              destination: o.destination,
              month: state.exactDay ? null : o.departDate.slice(0, 7),
              departDate: state.exactDay ? o.departDate : null,
              maxPriceEur: Math.ceil(o.priceEur),
              oneWay: state.oneWay,
              directOnly: state.directOnly,
            })
          }
        />
      )}
    </section>
      {(state.status !== "ok" || state.offers.length === 0) && <HowItWorks />}
    </>
  );
}

function Results({
  offers,
  fromOtherMonths,
  onCreateRule,
}: {
  offers: Offer[];
  fromOtherMonths: boolean;
  onCreateRule: (o: Offer) => void;
}) {
  const { t } = useLang();
  if (offers.length === 0) return <p className="panel-sub results-empty">{t("noResults")}</p>;
  return (
    <div className="results">
      {fromOtherMonths && <p className="panel-sub results-note">{t("otherMonths")}</p>}
      <table className="results-table">
        <thead>
          <tr>
            <th>{t("colPrice")}</th>
            <th>{t("colRoute")}</th>
            <th>{t("colDate")}</th>
            <th>{t("colAirline")}</th>
            <th>{t("colStops")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {offers.map((o) => (
            <ResultRow key={`${o.destination}-${o.departDate}-${o.returnDate}-${o.priceEur}`} offer={o} onCreateRule={onCreateRule} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type VerifyResult = Verification | ActionError;

function ResultRow({ offer, onCreateRule }: { offer: Offer; onCreateRule: (o: Offer) => void }) {
  const { t } = useLang();
  const [verification, setVerification] = useState<VerifyResult | null>(null);
  const [pending, startTransition] = useTransition();

  const verify = () => startTransition(async () => setVerification(await verifyAction(offer)));

  return (
    <tr>
      <td className="price">{offer.priceEur} €</td>
      <td>
        <DestinationCell offer={offer} />
      </td>
      <td className="nowrap">
        {offer.departDate}
        {offer.returnDate && <span className="muted"> ↩ {offer.returnDate}</span>}
        {offer.seenOn && <span className="seen">{t("seenAgo", daysSince(offer.seenOn, new Date()))}</span>}
      </td>
      <td>
        {offer.airlineName ?? offer.airline ?? "—"}
        {offer.airlineName && <span className="airline-code">{offer.airline}</span>}
      </td>
      <td>{offer.transfers ?? "—"}</td>
      <td>
        <div className="row-actions">
          {offer.bookingUrl && (
            <a href={offer.bookingUrl} target="_blank" rel="noopener noreferrer">
              Aviasales
            </a>
          )}
          <button
            type="button"
            className="secondary compact"
            onClick={verify}
            disabled={pending || verification?.status === "verified"}
          >
            {pending ? t("verifying") : t("verifyPrice")}
          </button>
          <button type="button" className="secondary compact" onClick={() => onCreateRule(offer)}>
            {t("createAlert")}
          </button>
        </div>
        {verification && <VerificationNote result={verification} cachedPrice={offer.priceEur} />}
      </td>
    </tr>
  );
}

function VerificationNote({ result, cachedPrice }: { result: VerifyResult; cachedPrice: number }) {
  const { t } = useLang();
  switch (result.status) {
    case "verified": {
      const diff = Math.round(result.priceEur - cachedPrice);
      return (
        <p className="verify-note">
          {t("googlePrice")} <strong>{result.priceEur} €</strong>{" "}
          <span className={diff > 0 ? "delta-up" : "delta-down"}>
            ({diff > 0 ? "+" : ""}
            {diff} €)
          </span>
          {result.url && (
            <>
              {" · "}
              <a href={result.url} target="_blank" rel="noopener noreferrer">
                {t("open")}
              </a>
            </>
          )}
        </p>
      );
    }
    case "no_flights":
      return <p className="verify-note muted">{t("noFlights")}</p>;
    case "quota_exhausted":
      return <p className="verify-note delta-up">{t("quotaBlocked", result.reason)}</p>;
    case "error":
      return <ActionErrorAlert error={result} />;
  }
}

/** "Milán MIL" with the country below; the tooltip adds the airport when the code is one. */
function DestinationCell({ offer }: { offer: Offer }) {
  const { lang } = useLang();
  const place = offer.destinationName;
  if (!place) {
    return (
      <span className="nowrap">
        {offer.origin} → {offer.destination}
      </span>
    );
  }
  const city = place.city[lang];
  const country = place.country?.[lang];
  const title = [place.airport ?? city, country].filter(Boolean).join(", ") + ` (${offer.destination})`;
  return (
    <span className="route-place" title={title}>
      <span className="nowrap">
        <span className="muted">{offer.origin} →</span> {city}
        <span className="airline-code">{offer.destination}</span>
      </span>
      {country && <span className="seen">{country}</span>}
    </span>
  );
}
