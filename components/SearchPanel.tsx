"use client";

import { useActionState, useState, useTransition } from "react";
import { checkRouteAction, searchAction, verifyAction, type ActionError, type SearchState } from "@/app/actions";
import { daysSince } from "@/lib/domain/freshness";
import type { Offer, UnpricedDestination, Verification } from "@/lib/domain/types";
import { useLang } from "@/lib/i18n";
import ActionErrorAlert from "./ActionErrorAlert";
import AirportInput from "./AirportInput";
import Field from "./Field";
import HowItWorks from "./HowItWorks";
import { EMPTY_DRAFT, type RuleDraft } from "./RuleForm";

export default function SearchPanel({ onCreateRule }: { onCreateRule: (draft: RuleDraft) => void }) {
  const { t } = useLang();
  const [state, action, pending] = useActionState<SearchState, FormData>(searchAction, { status: "idle" });
  const [, startSearch] = useTransition();
  const [exactDay, setExactDay] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  // Submitting through onSubmit keeps the typed values: a plain form action resets the form
  // after it runs, which left the date and the "Exact day" switch out of sync.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSearch(() => action(data));
  }

  return (
    <>
      <section className="panel">
        <h2>{t("searchTitle")}</h2>
        <p className="panel-sub">{t("searchSub")}</p>
        <form onSubmit={submit}>
          <div className="field-row">
            <Field label={t("origin")}>
              <AirportInput name="origin" defaultCode="MAD" required />
            </Field>
            <Field label={t("destinationAny")}>
              <AirportInput name="destination" />
            </Field>
            <Field label={exactDay ? t("travelDay") : t("travelMonth")}>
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
              <input type="checkbox" name="directOnly" defaultChecked /> {t("directOnly")}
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
            state={state}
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
  state,
  onCreateRule,
}: {
  state: Extract<SearchState, { status: "ok" }>;
  onCreateRule: (o: Offer) => void;
}) {
  const { t, lang } = useLang();
  const when = formatSearched(state.searched, lang);
  // The unpriced list sits under a long table: point to it from the top.
  const jump = state.unpriced.length > 0 && (
    <>
      {" · "}
      <a href="#unpriced">{t("unpricedJump", state.unpriced.length)}</a>
    </>
  );
  const caption = (
    <p className="panel-sub results-note">
      {t("resultsFor", when, state.oneWay, state.directOnly)}
      {jump}
    </p>
  );
  const unpriced = <UnpricedList state={state} onCreateRule={onCreateRule} />;
  if (state.offers.length === 0) {
    return (
      <div className="results">
        {caption}
        <p className="panel-sub results-empty">{t("noResults")}</p>
        {unpriced}
      </div>
    );
  }
  return (
    <div className="results">
      {state.fromOtherDates ? (
        <p className="panel-sub results-note">
          {t("otherDates", when)}
          {jump}
        </p>
      ) : (
        caption
      )}
      <table className="results-table">
        <thead>
          <tr>
            <th>{t("colPrice")}</th>
            <th>{t("colRoute")}</th>
            <th>{t("colDate")}</th>
            <th>{t("colAirline")}</th>
            <th>{t("colStops")}</th>
          </tr>
        </thead>
        <tbody>
          {state.offers.map((o) => (
            <ResultRow key={`${o.destination}-${o.departDate}-${o.returnDate}-${o.priceEur}`} offer={o} onCreateRule={onCreateRule} />
          ))}
        </tbody>
      </table>
      {unpriced}
    </div>
  );
}

/**
 * Direct routes with no recent cached fare. With an exact day each one can be checked live
 * (one SerpApi search); with a month the user is told to pick a day first.
 */
function UnpricedList({
  state,
  onCreateRule,
}: {
  state: Extract<SearchState, { status: "ok" }>;
  onCreateRule: (o: Offer) => void;
}) {
  const { t } = useLang();
  if (state.unpriced.length === 0) return null;
  return (
    <section className="unpriced" id="unpriced">
      <h3 className="unpriced-title">{t("unpricedTitle", state.unpriced.length)}</h3>
      <p className="panel-sub">{state.exactDay ? t("unpricedCheckHint") : t("unpricedPickDay")}</p>
      <ul className="unpriced-list">
        {state.unpriced.map((d) => (
          <UnpricedItem
            key={d.code}
            destination={d}
            origin={state.origin}
            searched={state.searched}
            exactDay={state.exactDay}
            onCreateRule={onCreateRule}
          />
        ))}
      </ul>
    </section>
  );
}

function UnpricedItem({
  destination,
  origin,
  searched,
  exactDay,
  onCreateRule,
}: {
  destination: UnpricedDestination;
  origin: string;
  searched: string;
  exactDay: boolean;
  onCreateRule: (o: Offer) => void;
}) {
  const { t, lang } = useLang();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [pending, startTransition] = useTransition();
  const check = () => startTransition(async () => setResult(await checkRouteAction(origin, destination.code, searched)));
  // The alert form takes an offer: the searched day (or month) and, once checked, the live price.
  const createRule = () =>
    onCreateRule({
      origin,
      destination: destination.code,
      departDate: exactDay ? searched : `${searched}-01`,
      priceEur: result?.status === "verified" ? result.priceEur : EMPTY_DRAFT.maxPriceEur,
    });
  const city = destination.name?.city[lang] ?? destination.code;
  const country = destination.name?.country?.[lang];

  return (
    <li className="unpriced-item">
      <span className="unpriced-place">
        {city}
        <span className="airline-code">{destination.code}</span>
        {country && <span className="seen">{country}</span>}
      </span>
      <span className="row-actions">
        {exactDay && !result && (
          <button type="button" className="secondary compact" onClick={check} disabled={pending}>
            {pending ? t("verifying") : t("checkLive")}
          </button>
        )}
        <button type="button" className="secondary compact" onClick={createRule}>
          {t("createAlert")}
        </button>
      </span>
      {result && <VerificationNote result={result} cachedPrice={null} />}
    </li>
  );
}

/** "21 de febrero de 2027" for a day, "febrero de 2027" for a month. */
function formatSearched(searched: string, lang: string): string {
  const day = searched.length === 10;
  return new Intl.DateTimeFormat(lang, {
    day: day ? "numeric" : undefined,
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day ? searched : `${searched}-01`}T12:00:00Z`));
}

type VerifyResult = Verification | ActionError;

function ResultRow({ offer, onCreateRule }: { offer: Offer; onCreateRule: (o: Offer) => void }) {
  const { t } = useLang();
  const [verification, setVerification] = useState<VerifyResult | null>(null);
  const [pending, startTransition] = useTransition();

  const verify = () => startTransition(async () => setVerification(await verifyAction(offer)));

  // Two rows per fare: the data, then a full-width line of actions, so long names never push
  // the buttons out of the card.
  return (
    <>
      <tr className="result-row">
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
        <td className="stops" data-label={t("colStops")}>
          {offer.transfers ?? "—"}
        </td>
      </tr>
      <tr className="result-actions">
        <td colSpan={5}>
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
    </>
  );
}

/** Live price result; without a cached price (unpriced routes) there is no difference to show. */
function VerificationNote({ result, cachedPrice }: { result: VerifyResult; cachedPrice: number | null }) {
  const { t } = useLang();
  switch (result.status) {
    case "verified": {
      const diff = cachedPrice === null ? null : Math.round(result.priceEur - cachedPrice);
      return (
        <p className="verify-note">
          {t("googlePrice")} <strong>{result.priceEur} €</strong>{" "}
          {diff !== null && (
            <span className={diff > 0 ? "delta-up" : "delta-down"}>
              ({diff > 0 ? "+" : ""}
              {diff} €)
            </span>
          )}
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
      <span>
        <span className="muted">{offer.origin} →</span> {city}
        <span className="airline-code">{offer.destination}</span>
      </span>
      {country && <span className="seen">{country}</span>}
    </span>
  );
}
