"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, PlaneIcon, SwapIcon } from "@/components/icons";
import { useFlightSearch } from "./FlightSearchContext";
import "./FlightSearchSearchBar.css";
import { todayValue } from "@/lib/format";
import type { FlightSearchQuery } from "@/types/api";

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

export default function HeroSearchBar() {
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

  const totalTravellers = adults + children + infants;

  const searchLabel = `${totalTravellers} Traveller${totalTravellers === 1 ? "" : "s"} · ${cabinClass}`;

  const isValid =
    from.trim() !== "" &&
    to.trim() !== "" &&
    from !== to &&
    departDate !== "" &&
    (tripType !== "round-trip" || (returnDate !== "" && returnDate >= departDate));

  const today = todayValue();

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    const query: FlightSearchQuery = {
      from: from.trim(),
      to: to.trim(),
      departDate,
      returnDate: tripType === "round-trip" ? returnDate : undefined,
      travellers: adults,
      cabinClass,
    };

    const params = new URLSearchParams({
      from: query.from ?? "",
      to: query.to ?? "",
      departDate: query.departDate ?? "",
      returnDate: query.returnDate || "",
      travellers: String(query.travellers),
      cabinClass: query.cabinClass ?? "Economy",
    });
    if (query.returnDate) params.set("return", query.returnDate);

    router.push(`/flights/search?${params.toString()}`);
  };

  const handleTripType = (value: "one-way" | "round-trip") => {
    setTripType(value);
    if (value === "one-way") setReturnDate("");
  };

  const handleSwap = () => {
    setFrom(to);
    setTo(from);
  };

  const handlePaxChange = (kind: "adults" | "children" | "infants", delta: number) => {
    if (kind === "adults") {
      setAdults(Math.max(1, Math.min(9, adults + delta)));
    } else if (kind === "children") {
      setChildren(Math.max(0, Math.min(9, children + delta)));
    } else {
      setInfants(Math.max(0, Math.min(9, infants + delta)));
    }
  };

  const [paxOpen, setPaxOpen] = useState(false);

  const togglePax = () => setPaxOpen((open) => !open);

  const closePax = () => setPaxOpen(false);

  return (
    <section
      role="search"
      aria-label="Search flights"
      className="flight-search-bar hero-search-bar"
    >
      <div className="search-surface search-surface--desktop">
        <form noValidate autoComplete="off" className="search-body" onSubmit={handleSearch}>
          <div className="search-toolbar">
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
            <p className="caption">
              Domestic and international flights at the best fares
            </p>
          </div>

          <div className="search-bar">
            {/* From */}
            <div className="field field--from">
              <span className="field__icon" aria-hidden="true">
                <PlaneIcon className="field-icon" />
              </span>
              <div className="field__content">
                <span className="field__label">From</span>
                <div className="field__control">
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
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="airport-control"
                  />
                  <datalist id="flight-airports">
                    {AIRPORTS.map((airport) => (
                      <option key={airport} value={airport} />
                    ))}
                  </datalist>
                </div>
              </div>
              <span className="uw-sub">Departure city or airport</span>
            </div>

            {/* Swap */}
            <button
              type="button"
              aria-label="Swap departure and destination"
              title="Swap"
              className="swap-btn"
              disabled={!from.trim() || !to.trim()}
              onClick={handleSwap}
            >
              <SwapIcon className="swap-icon" />
            </button>

            {/* To */}
            <div className="field field--to">
              <span className="field__icon" aria-hidden="true">
                <PlaneIcon className="field-icon" />
              </span>
              <div className="field__content">
                <span className="field__label">To</span>
                <div className="field__control">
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
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                    className="airport-control"
                  />
                </div>
              </div>
              <span className="uw-sub">Arrival city or airport</span>
            </div>

            {/* Departure */}
            <div className="field field--date field--depart">
              <span className="field__icon" aria-hidden="true">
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
              <div className="field__content">
                <span className="field__label">Departure</span>
                <div className="date-control">
                  <span className="date-control__value">
                    {departDate
                      ? new Date(departDate).toLocaleDateString("en-KE", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })
                      : "–"}
                  </span>
                  <input
                    type="date"
                    min={today}
                    value={departDate}
                    onChange={(event) => {
                      setDepartDate(event.target.value);
                      if (returnDate && event.target.value > returnDate)
                        setReturnDate("");
                    }}
                    aria-label="Departure date"
                    className="date-input"
                  />
                </div>
                <span className="uw-sub">
                  {departDate
                    ? new Date(departDate).toLocaleDateString("en-GB", {
                        weekday: "long",
                      })
                    : "Tuesday"}
                </span>
              </div>
            </div>

            {/* Return */}
            <div
              className={`field field--date field--return field--ghost ${tripType === "round-trip" ? "" : "field--hidden"}`}
            >
              <span className="field__icon" aria-hidden="true">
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
              <div className="field__content">
                <span className="field__label">Return</span>
                <div className="date-control">
                  <span
                    className={`date-control__value ${returnDate ? "" : "date-control__value--placeholder"}`}
                  >
                    {returnDate
                      ? new Date(returnDate).toLocaleDateString("en-KE", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })
                      : "+ Add return"}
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
                  <span className={`uwSub ${returnDate ? "" : "date-control__value--placeholder"}`}>
                    {returnDate ? "" : "+ Add return"}
                  </span>
                </div>
                <span className="uw-sub">Book a round trip</span>
              </div>
            </div>

            {/* Travellers & class */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={togglePax}
                aria-expanded={paxOpen}
                aria-haspopup="dialog"
                className={`field field--pax transition hover:bg-[#f8fafc] focus-within:border-[#ea0c6a] focus-within:ring-1 focus-within:ring-[#ea0c6a]/20`}
              >
                <span className="field__icon" aria-hidden="true">
                  <ChevronDownIcon className={`chevron ${paxOpen ? "chevron--open" : ""}`} />
                </span>
                <div className="field__content">
                  <span className="field__label">Travellers &amp; class</span>
                  <div className="uw-pax">
                    <span className="uw-sub">
                      <b>{totalTravellers}</b> Traveller{totalTravellers === 1 ? "" : "s"}
                    </span>
                    <span className="uw-sub">{cabinClass}</span>
                  </div>
                </div>
              </button>

              {paxOpen && (
                <div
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
                          onClick={() => setAdults(Math.max(1, adults - 1))}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{adults}</span>
                        <button
                          type="button"
                          aria-label="Add traveller"
                          disabled={adults >= 9}
                          onClick={() => setAdults(Math.min(9, adults + 1))}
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
                          onClick={() => setChildren(Math.max(0, children - 1))}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{children}</span>
                        <button
                          type="button"
                          aria-label="Add children"
                          disabled={children >= 9}
                          onClick={() => setChildren(Math.min(9, children + 1))}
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
                          onClick={() => setInfants(Math.max(0, infants - 1))}
                          className="pax-btn"
                        >
                          −
                        </button>
                        <span className="pax-count">{infants}</span>
                        <button
                          type="button"
                          aria-label="Add infants"
                          disabled={infants >= 9}
                          onClick={() => setInfants(Math.min(9, infants + 1))}
                          className="pax-btn"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="pax-section">
                      <span className="pax-section__title">Class</span>
                      <div className="cabin-group">
                        {["Economy", "Premium Economy", "Business", "First Class"].map((cls) => (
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

            {/* CTA */}
            <div className={`field field--cta`}>
              <button
                type="submit"
                className={`search-btn ${!isValid ? "search-btn--invalid" : ""}`}
                disabled={!isValid}
                aria-describedby="flight-search-error"
              >
                <i className="fas fa-search" />
                <span className="searchBtn__long">Search flights</span>
              </button>
            </div>
          </div>

          <datalist id="flight-airports">
            {AIRPORTS.map((airport) => (
              <option key={airport} value={airport} />
            ))}
          </datalist>

          {/* Search meta */}
          <div className="search-meta">
            <div className="popular-row" aria-label="Popular routes from Nairobi">
              <span className="popular-row-label">
                <i className="fas fa-bolt" /> Popular from Nairobi:
              </span>
              {["Mombasa", "Kisumu", "Diani", "Eldoret", "London"].map((city) => (
                <button key={city} type="button" className="popular-chip">
                  {city}
                </button>
              ))}
            </div>
            <div className="search-footer">
              <span className="search-footer__note">
                <i className="fas fa-lock" /> Pay securely with
              </span>
              <div className="payment-logos">
                <img height="20" alt="M-Pesa" src="/images/brands/mpesa.webp" />
                <img height="20" alt="Airtel Money" src="/images/brands/airtel.webp" />
                <img height="20" alt="Visa" src="/images/brands/visa.png" />
              </div>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
