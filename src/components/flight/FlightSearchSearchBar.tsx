"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, PlaneIcon, SwapIcon, UserIcon } from "@/components/icons";
import { useFlightSearch } from "./FlightSearchContext";
import type { FlightSearchQuery } from "@/types/api";
import "./FlightSearchSearchBar.css";

function localDateValue(date: Date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface FlightSearchSearchBarProps {
  /** Controlled departure airport value (overrides shared context). */
  from?: string;
  /** Controlled departure airport change handler. */
  onFromChange?: (value: string) => void;
  /** Controlled destination airport value (overrides shared context). */
  to?: string;
  /** Controlled destination airport change handler. */
  onToChange?: (value: string) => void;
  /** Callback fired when the user submits a valid search. */
  onSearch?: (query: FlightSearchQuery) => void;
  /** Variant: "results" removes surface border/shadow; "sticky" uses compact sticky surface. */
  variant?: "desktop" | "results" | "sticky";
}

const AIRPORTS = [
  "Nairobi (NBO)",
  "Mombasa (MBA)",
  "Kisumu (KIS)",
  "Eldoret (EDL)",
  "Malindi (MYD)",
  "Zanzibar (ZNZ)",
  "Kampala (EBB)",
  "Dubai (DXB)",
  "London (LHR)",
  "Amsterdam (AMS)",
  "New York (JFK)",
  "Rome (FCO)",
];

const CABIN_CLASSES = ["Economy", "Premium Economy", "Business", "First Class"] as const;

export default function FlightSearchSearchBar({
  from: controlledFrom,
  onFromChange,
  to: controlledTo,
  onToChange,
  onSearch,
  variant = "desktop",
}: FlightSearchSearchBarProps) {
  const today = localDateValue();

  const {
    from,
    to,
    tripType,
    departDate,
    returnDate,
    adults,
    children,
    infants,
    cabinClass,
    setFrom,
    setTo,
    setTripType,
    setDepartDate,
    setReturnDate,
    setAdults,
    setChildren,
    setInfants,
    setCabinClass,
  } = useFlightSearch();

  const router = useRouter();

  // Controlled values take precedence; otherwise fall back to shared context.
  const fromValue = controlledFrom !== undefined ? controlledFrom : from;
  const toValue = controlledTo !== undefined ? controlledTo : to;

  const paxMenuRef = useRef<HTMLDivElement>(null);

  const searchLabel = useMemo(() => {
    const total = adults + children + infants;
    return `${total} Traveller${total === 1 ? "" : "s"} · ${cabinClass}`;
  }, [adults, children, infants, cabinClass]);

  const isValid = useMemo(() => {
    if (!fromValue.trim() || !toValue.trim()) return false;
    if (fromValue === toValue) return false;
    if (!departDate) return false;
    if (tripType === "round-trip" && (!returnDate || returnDate < departDate))
      return false;
    return true;
  }, [tripType, fromValue, toValue, departDate, returnDate]);

  const handleSearch = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (!isValid) return;
      const query: FlightSearchQuery = {
        from: fromValue.trim(),
        to: toValue.trim(),
        departDate,
        returnDate: tripType === "round-trip" ? returnDate : undefined,
        travellers: adults,
        cabinClass,
      };
      onSearch?.(query);
      const params = new URLSearchParams({
        from: query.from ?? "",
        to: query.to ?? "",
        departDate: query.departDate ?? "",
        returnDate: query.returnDate || "",
        travellers: String(adults),
        children: String(children),
        infants: String(infants),
        cabinClass,
      });
      if (returnDate) params.set("return", returnDate);
      router.push(`/flights/search?${params.toString()}`);
    },
    [isValid, fromValue, toValue, departDate, returnDate, tripType, adults, cabinClass, onSearch, router]
  );

  const handleTripType = useCallback((value: "one-way" | "round-trip") => {
    setTripType(value);
    if (value === "one-way") setReturnDate("");
  }, [setTripType, setReturnDate]);

  const handleSwap = useCallback(() => {
    setFrom(toValue);
    setTo(fromValue);
    onToChange?.(fromValue);
    onFromChange?.(toValue);
  }, [fromValue, toValue, setFrom, setTo, onFromChange, onToChange]);

  const handlePaxChange = useCallback(
    (kind: "adults" | "children" | "infants", delta: number) => {
      if (kind === "adults") {
        setAdults(Math.max(1, Math.min(9, adults + delta)));
      } else if (kind === "children") {
        setChildren(Math.max(0, Math.min(9, children + delta)));
      } else {
        setInfants(Math.max(0, Math.min(9, infants + delta)));
      }
    },
    [setAdults, setChildren, setInfants, adults, children, infants]
  );

  const [paxOpen, setPaxOpen] = useState(false);
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);

  const togglePax = useCallback(() => setPaxOpen((open) => !open), []);

  const closePax = useCallback(() => setPaxOpen(false), []);

  const isDesktop = variant === "desktop";
  const isSticky = variant === "sticky";

  return (
    <section
      role="search"
      aria-label="Search flights"
      className="flight-search-bar"
    >
      <div
        className={`search-surface ${
          variant === "results"
            ? "search-surface--results"
            : variant === "sticky"
              ? "search-surface--sticky"
              : "search-surface--desktop"
        }`}
      >
        <form noValidate autoComplete="off" className="search-body" onSubmit={handleSearch}>
          {/* Trip type toggle — only shown on desktop hero variant */}
          {isDesktop && (
            <div
              role="radiogroup"
              aria-label="Trip type"
              className="trip-toggle"
            >
              <button
                type="button"
                role="radio"
                aria-checked={tripType === "round-trip"}
                className={`trip-toggle__btn ${tripType === "round-trip" ? "trip-toggle__btn--active" : ""}`}
                onClick={() => handleTripType("round-trip")}
              >
                <SwapIcon className="trip-toggle__icon" />
                Round trip
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={tripType === "one-way"}
                className={`trip-toggle__btn ${tripType === "one-way" ? "trip-toggle__btn--active" : ""}`}
                onClick={() => handleTripType("one-way")}
              >
                <PlaneIcon className="trip-toggle__icon" />
                One way
              </button>
            </div>
          )}

          {/* From */}
          <div className="field dock-field--from relative flex flex-1 gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc]">
            {isDesktop && (
              <span aria-hidden="true" className="field__icon">
                <PlaneIcon className="field-icon" />
              </span>
            )}
            <label className="flex min-w-0 flex-1 flex-col">
              <span className="field__label text-[14px] font-medium leading-5 text-[#475569]">
                From
              </span>
              <div className="relative w-full">
                <input
                  type="text"
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-haspopup="listbox"
                  placeholder="City or airport"
                  aria-label="Departure city or airport"
                  list="flight-airports"
                  aria-controls="flight-airports"
                  value={fromValue}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    onFromChange?.(event.target.value);
                  }}
                  onFocus={() => setFromFocused(true)}
                  onBlur={() => setFromFocused(false)}
                  className="airport-control"
                />
                <datalist id="flight-airports">
                  {AIRPORTS.map((airport) => (
                    <option key={airport} value={airport} />
                  ))}
                </datalist>
              </div>
              {variant !== "desktop" && (
                <span className="mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b]">
                  Departure city or airport
                </span>
              )}
            </label>
          </div>

          {/* Swap */}
          <span aria-hidden="true" className="field-divider border-t border-[#dbe2ea]" />

          <div className="field dock-field--to relative flex flex-1 gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc]">
            {isDesktop && (
              <span aria-hidden="true" className="field__icon">
                <PlaneIcon className="field-icon" />
              </span>
            )}
            <label className="flex min-w-0 flex-1 flex-col">
              <span className="field__label text-[14px] font-medium leading-5 text-[#475569]">To</span>
              <div className="relative w-full">
                <input
                  type="text"
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-haspopup="listbox"
                  placeholder="City or airport"
                  aria-label="Arrival city or airport"
                  list="flight-airports"
                  aria-controls="flight-airports"
                  value={toValue}
                  onChange={(event) => {
                    setTo(event.target.value);
                    onToChange?.(event.target.value);
                  }}
                  onFocus={() => setToFocused(true)}
                  onBlur={() => setToFocused(false)}
                  className="airport-control"
                />
              </div>
              {variant !== "desktop" && (
                <span className="mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b]">
                  Arrival city or airport
                </span>
              )}
            </label>
            <button
              type="button"
              aria-label="Swap departure and destination"
              title="Swap"
              className="swap-btn"
              onClick={handleSwap}
              disabled={!fromValue.trim() || !toValue.trim()}
            >
              <SwapIcon className="swap-icon" />
            </button>
          </div>

          <span aria-hidden="true" className="field-divider border-t border-[#dbe2ea]" />

          {/* Departure */}
          <div className={`field dock-field relative flex gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc]`}>
            {isDesktop && (
              <span aria-hidden="true" className="field__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="date-icon"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M8 3v4M16 3v4M3 11h18" />
                </svg>
              </span>
            )}
            <div className="relative flex min-w-0 flex-1 flex-col focus-within:rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-brand">
              <button
                type="button"
                onClick={() => setFromFocused(true)}
                aria-haspopup="dialog"
                aria-expanded={fromFocused}
                aria-label="Departure date"
                className="flex min-w-0 flex-1 flex-col text-left"
              >
                <span className="dock-field-label flex w-fit items-center gap-1.5 text-[14px] font-medium leading-5 text-[#475569]">
                  Departure
                </span>
                <span className="date-control__value block h-[38px] text-[18px] font-semibold leading-[38px] text-[#0f172a]">
                  {departDate
                    ? new Date(departDate).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })
                    : "–"}
                </span>
                <input
                  type="date"
                  min={today}
                  value={departDate}
                  onChange={(event) => {
                    setDepartDate(event.target.value);
                    if (returnDate && event.target.value > returnDate) setReturnDate("");
                  }}
                  aria-label="Departure date"
                  className="date-input"
                />
              </button>
              {variant !== "desktop" && (
                <span className="mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b]">
                  {departDate
                    ? new Date(departDate).toLocaleDateString("en-GB", { weekday: "long" })
                    : "Tuesday"}
                </span>
              )}
            </div>
          </div>

          <span aria-hidden="true" className="field-divider border-t border-[#dbe2ea]" />

          {/* Return */}
          <div className={`field dock-field relative flex gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc] ${tripType === "round-trip" ? "" : "field--hidden"}`}>
            {isDesktop && (
              <span aria-hidden="true" className="field__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="date-icon"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M8 3v4M16 3v4M3 11h18" />
                </svg>
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="dock-field-label flex items-center gap-1.5 text-[14px] font-medium leading-5 text-[#475569]">
                Return
              </span>
              <button
                type="button"
                className="dock-return-button block h-[38px] text-left text-[20px] font-extrabold leading-[38px] text-brand"
              >
                + Add return
              </button>
              {variant !== "desktop" && returnDate && (
                <span className="mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b]">
                  {new Date(returnDate).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })}
                </span>
              )}
            </div>
            {isDesktop && tripType === "round-trip" && (
              <input
                type="date"
                min={departDate || today}
                value={returnDate}
                onChange={(event) => setReturnDate(event.target.value)}
                aria-label="Return date"
                className="date-input"
              />
            )}
          </div>

          {/* Travellers & class */}
          <div className="field relative flex flex-1 gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc]">
            {variant === "desktop" && (
              <span aria-hidden="true" className="field__icon">
                <UserIcon className="pax-icon" />
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="field__label text-[14px] font-medium leading-5 text-[#475569]">
                Travellers &amp; class
              </span>
              <button
                type="button"
                onClick={togglePax}
                aria-expanded={paxOpen}
                aria-haspopup="dialog"
                className="pax-trigger"
              >
                <span className="pax-label">{searchLabel}</span>
                <ChevronDownIcon className={`chevron ${paxOpen ? "chevron--open" : ""}`} />
              </button>

              {paxOpen && (
                <div
                  ref={paxMenuRef}
                  className="pax-menu"
                  onClick={closePax}
                  role="dialog"
                  aria-modal="true"
                >
                  <div className="pax-menu__inner" onClick={(e) => e.stopPropagation()}>
                    <div className="pax-section">
                      <h3 className="pax-section__title">Travellers</h3>
                      <p className="pax-section__subtitle">Adults and children</p>
                      <div className="pax-group">
                        <button
                          type="button"
                          aria-label="Remove traveller"
                          disabled={adults <= 1}
                          onClick={() => handlePaxChange("adults", -1)}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{adults}</span>
                        <button
                          type="button"
                          aria-label="Add traveller"
                          disabled={adults >= 9}
                          onClick={() => handlePaxChange("adults", 1)}
                          className="pax-btn"
                        >
                          +
                        </button>
                      </div>
                      <div className="pax-group">
                        <button
                          type="button"
                          aria-label="Remove children"
                          disabled={children <= 0}
                          onClick={() => handlePaxChange("children", -1)}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{children}</span>
                        <button
                          type="button"
                          aria-label="Add children"
                          disabled={children >= 9}
                          onClick={() => handlePaxChange("children", 1)}
                          className="pax-btn"
                        >
                          +
                        </button>
                      </div>
                      <div className="pax-group">
                        <button
                          type="button"
                          aria-label="Remove infants"
                          disabled={infants <= 0}
                          onClick={() => handlePaxChange("infants", -1)}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{infants}</span>
                        <button
                          type="button"
                          aria-label="Add infants"
                          disabled={infants >= 9}
                          onClick={() => handlePaxChange("infants", 1)}
                          className="pax-btn"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="pax-section">
                      <span className="pax-section__title">Class</span>
                      <div className="cabin-group">
                        {CABIN_CLASSES.map((cls) => (
                          <button
                            type="button"
                            key={cls}
                            role="radio"
                            aria-checked={cabinClass === cls}
                            className={`cabin-btn ${cabinClass === cls ? "cabin-btn--active" : ""}`}
                            onClick={() => setCabinClass(cls)}
                          >
                            {cls}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button type="button" onClick={closePax} className="pax-done">
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CTA */}
          <div className="field field--cta">
            <button
              type="submit"
              className={`search-btn ${!isValid ? "search-btn--invalid" : ""}`}
              disabled={!isValid}
              aria-describedby="flight-search-error"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="search-icon"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="search-btn__long">Search flights</span>
            </button>
          </div>

        </form>
      </div>

      {/* Mobile form — shares context, has visible CTA */}
      <form
        noValidate
        className="mobile-search mh-form"
        onSubmit={handleSearch}
      >
        <div className="mh-cardwrap">
          <div className="mh-card">
            <div className="mobile-search__header mh-toggle-row">
              <div role="radiogroup" aria-label="Trip type" className="trip-toggle mh-toggle">
                <button
                  type="button"
                  role="radio"
                  aria-checked={tripType === "round-trip"}
                  className={`trip-toggle__btn mh-toggle__btn ${tripType === "round-trip" ? "trip-toggle__btn--active" : ""}`}
                  onClick={() => handleTripType("round-trip")}
                >
                  <SwapIcon className="trip-toggle__icon" />
                  Round trip
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={tripType === "one-way"}
                  className={`trip-toggle__btn mh-toggle__btn ${tripType === "one-way" ? "trip-toggle__btn--active" : ""}`}
                  onClick={() => handleTripType("one-way")}
                >
                  <PlaneIcon className="trip-toggle__icon" />
                  One way
                </button>
              </div>
            </div>

            <div className="mh-panel">
              <fieldset className="mobile-search__fieldset mh-fields">
                <legend className="mobile-search__legend">Flight</legend>

                <div className="mobile-route mh-route">
                  <button
                    type="button"
                    className="mobile-field mh-field"
                    onClick={() => setFromFocused(true)}
                  >
                    <span className="mobile-field__icon mh-field__icon" aria-hidden="true">
                      <PlaneIcon className="mobile-icon" />
                    </span>
                    <span className="mobile-field__text mh-field__text">
                      <span className="mobile-field__label mh-field__label">From</span>
                      <span className="mobile-field__value mh-field__value">
                        {fromValue || "Nairobi (NBO)"}
                      </span>
                    </span>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mobile-field__chevron mh-field__chevron"
                      aria-hidden="true"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    aria-label="Swap departure and destination"
                    className="mobile-swap mh-swap"
                    onClick={handleSwap}
                    disabled={!fromValue.trim() || !toValue.trim()}
                  >
                    <SwapIcon className="swap-icon" />
                  </button>

                  <button
                    type="button"
                    className="mobile-field mh-field"
                    onClick={() => setToFocused(true)}
                  >
                    <span className="mobile-field__icon mh-field__icon" aria-hidden="true">
                      <PlaneIcon className="mobile-icon" />
                    </span>
                    <span className="mobile-field__text mh-field__text">
                      <span className="mobile-field__label mh-field__label">To</span>
                      <span className="mobile-field__value mh-field__value">
                        {toValue || "Mombasa (MBA)"}
                      </span>
                    </span>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mobile-field__chevron mh-field__chevron"
                      aria-hidden="true"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                </div>

                <div className="mobile-dates mh-dates">
                  <div
                    className="mobile-field mh-field relative"
                    onClick={() => setFromFocused(true)}
                  >
                    <span className="mobile-field__icon mh-field__icon" aria-hidden="true">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="date-icon"
                        aria-hidden="true"
                      >
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M8 3v4M16 3v4M3 11h18" />
                      </svg>
                    </span>
                    <span className="mobile-field__text mh-field__text">
                      <span className="mobile-field__label mh-field__label">Departure</span>
                      <span className="mobile-field__value mh-field__value">
                        {departDate ? new Date(departDate).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" }) : "–"}
                      </span>
                    </span>
                    <input
                      type="date"
                      min={today}
                      value={departDate}
                      onChange={(event) => {
                        setDepartDate(event.target.value);
                        if (returnDate && event.target.value > returnDate) setReturnDate("");
                      }}
                      aria-label="Departure date"
                      className="date-input"
                    />
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mobile-field__chevron mh-field__chevron"
                      aria-hidden="true"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>

                  <div
                    className={`mobile-field mh-field mobile-field--ghost ${tripType === "round-trip" ? "" : "field--hidden"} relative`}
                    onClick={() => setToFocused(true)}
                  >
                    <span className="mobile-field__icon mh-field__icon" aria-hidden="true">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="date-icon"
                        aria-hidden="true"
                      >
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M8 3v4M16 3v4M3 11h18" />
                      </svg>
                    </span>
                    <span className="mobile-field__text mh-field__text">
                      <span className="mobile-field__label mh-field__label">Return</span>
                      <span
                        className={`mobile-field__value mh-field__value ${returnDate ? "" : "mobile-field__value--placeholder"}`}
                      >
                        {returnDate ? new Date(returnDate).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" }) : "+ Add return"}
                      </span>
                    </span>
                    {tripType === "round-trip" && (
                      <input
                        type="date"
                        min={departDate || today}
                        value={returnDate}
                        onChange={(event) => setReturnDate(event.target.value)}
                        aria-label="Return date"
                        className="date-input"
                      />
                    )}
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mobile-field__chevron mh-field__chevron"
                      aria-hidden="true"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                </div>

                <button
                  type="button"
                  className="mobile-field mh-field mh-field--edit"
                  onClick={togglePax}
                >
                  <span className="mobile-field__icon mh-field__icon" aria-hidden="true">
                    <UserIcon className="mobile-icon" />
                  </span>
                  <span className="mobile-field__text mh-field__text">
                    <span className="mobile-field__label mh-field__label">Travellers &amp; class</span>
                    <span className="mobile-field__value mh-field__value">
                      {searchLabel}
                    </span>
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mobile-field__chevron mh-field__chevron"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </fieldset>

              <button
                type="submit"
                className={`search-btn search-btn--block mh-submit ${!isValid ? "search-btn--invalid" : ""}`}
                disabled={!isValid}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="search-icon"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span>Search flights</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
