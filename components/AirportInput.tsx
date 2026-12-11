"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Place } from "@/lib/domain/types";
import { useLang } from "@/lib/i18n";

const DEBOUNCE_MS = 200;

function placeLabel(p: Place): string {
  return p.type === "airport" && p.city ? `${p.city}, ${p.name}` : p.name;
}

/**
 * City or airport field with suggestions. The visible text is free; the form submits the
 * IATA code in a hidden input, either from a picked suggestion or a typed 3-letter code.
 */
export default function AirportInput({
  name,
  defaultCode = "",
  required = false,
}: {
  name: string;
  defaultCode?: string;
  required?: boolean;
}) {
  const { t, lang } = useLang();
  const listId = useId();
  const [text, setText] = useState(defaultCode);
  const [code, setCode] = useState(defaultCode);
  const [places, setPlaces] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Only search after the user types: a prefilled or picked value keeps the list closed.
    if (!typed.current) return;
    const term = text.trim();
    if (term.length < 2) {
      setPlaces([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(term)}&lang=${lang}`, { signal: controller.signal });
        const found: Place[] = res.ok ? await res.json() : [];
        setPlaces(found);
        setActive(found.length > 0 ? 0 : -1);
        setOpen(document.activeElement === inputRef.current);
      } catch {
        // Aborted by a newer keystroke, or offline: keep the typed text.
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, lang]);

  function onType(value: string) {
    typed.current = true;
    setText(value);
    // A bare 3-letter code is accepted as typed; anything else needs a suggestion.
    setCode(/^[a-z]{3}$/i.test(value.trim()) ? value.trim().toUpperCase() : "");
  }

  function pick(p: Place) {
    typed.current = false;
    setText(`${placeLabel(p)} (${p.code})`);
    setCode(p.code);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || places.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % places.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + places.length) % places.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(places[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const invalid = text.trim() !== "" && code === "";

  useEffect(() => {
    inputRef.current?.setCustomValidity(invalid ? t("placePickHint") : "");
  }, [invalid, t]);

  return (
    <div className="combo">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={t("placePlaceholder")}
        value={text}
        required={required}
        onChange={(e) => onType(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => typed.current && places.length > 0 && setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      <input type="hidden" name={name} value={code} />
      {open && (
        <ul className="combo-list" id={listId} role="listbox">
          {places.length === 0 ? (
            <li className="combo-empty">{t("placeNoMatches")}</li>
          ) : (
            places.map((p, i) => (
              <li
                key={`${p.type}-${p.code}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? "active" : undefined}
                // mousedown fires before the input's blur closes the list.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
              >
                <span className="combo-code">{p.code}</span>
                <span className="combo-place">
                  <span className="combo-name">{placeLabel(p)}</span>
                  {p.country && <span className="combo-country">{p.country}</span>}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
      {invalid && <span className="combo-hint">{t("placePickHint")}</span>}
    </div>
  );
}
