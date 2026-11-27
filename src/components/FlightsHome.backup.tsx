"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarIcon,
  ChevronDownIcon,
  PlaneIcon,
  SearchIcon,
  SwapIcon,
} from "@/components/icons";
import Header from "@/components/Header";

const destinations = [
  { name: "Mombasa", code: "MBA", image: "/images/cities/mombasa.webp" },
  { name: "Kisumu", code: "KIS", image: "/images/cities/kisumu.webp" },
  { name: "Diani", code: "UKA", image: "/images/cities/mombasa.webp" },
  { name: "Eldoret", code: "EDL", image: "/images/cities/kitale.webp" },
  { name: "Amsterdam", code: "AMS", image: "/images/cities/kampala.webp" },
  { name: "London", code: "LHR", image: "/images/cities/kampala.webp" },
  { name: "New York", code: "JFK", image: "/images/cities/kampala.webp" },
  { name: "Rome", code: "FCO", image: "/images/cities/kampala.webp" },
];

const routes = [
  ["Nairobi", "Mombasa", "NBO", "MBA", "about 1 hour", "423 km"],
  ["Mombasa", "Nairobi", "MBA", "NBO", "about 1 hour", "423 km"],
  ["Nairobi", "Kisumu", "NBO", "KIS", "about 50 minutes", "280 km"],
  ["Kisumu", "Nairobi", "KIS", "NBO", "about 50 minutes", "280 km"],
  ["Nairobi", "Eldoret", "NBO", "EDL", "about 50 minutes", "268 km"],
  ["Eldoret", "Nairobi", "EDL", "NBO", "about 50 minutes", "268 km"],
  ["Nairobi", "Kitale", "WIL", "KTL", "about 1 hour 15 minutes", "336 km"],
  ["Nairobi", "Malindi", "NBO", "MYD", "about 1 hour", "412 km"],
  ["Nairobi", "Diani", "NBO", "UKA", "about 1 hour 15 minutes", "442 km"],
  ["Nairobi", "Lamu", "WIL", "LAU", "about 1 hour 30 minutes", "455 km"],
] as const;

const internationalRoutes = [
  ["Nairobi", "Kampala", "NBO", "EBB", "about 1 hour 15 minutes", "522 km"],
  ["Nairobi", "Zanzibar", "NBO", "ZNZ", "about 1 hour 45 minutes", "1,020 km"],
  ["Nairobi", "Dubai", "NBO", "DXB", "about 5 hours", "3,540 km"],
  ["Nairobi", "London", "NBO", "LHR", "about 9 hours", "6,850 km"],
  ["Mombasa", "Zanzibar", "MBA", "ZNZ", "about 1 hour", "730 km"],
  ["Nairobi", "Addis Ababa", "NBO", "ADD", "about 2 hours", "1,170 km"],
  ["Nairobi", "Johannesburg", "NBO", "JNB", "about 4 hours", "2,910 km"],
] as const;

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function routeSlug(city: string) {
  return city.toLowerCase().replace(/\s+/g, "-");
}

export default function FlightsHome() {
  const today = localDateValue();
  const [tripType, setTripType] = useState<"one-way" | "round-trip">("one-way");
  const [from, setFrom] = useState("Nairobi (NBO)");
  const [to, setTo] = useState("");
  const [travellers, setTravellers] = useState(1);
  const [className, setClassName] = useState("Economy");
  const [notice, setNotice] = useState("");
  const [departureDate, setDepartureDate] = useState(today);
  const [returnDate, setReturnDate] = useState("");
  const [travellerMenuOpen, setTravellerMenuOpen] = useState(false);
  const [activeRouteTab, setActiveRouteTab] = useState<
    "domestic" | "international"
  >("domestic");

  const searchLabel = useMemo(
    () =>
      `${travellers} Traveller${travellers === 1 ? "" : "s"} · ${className}`,
    [travellers, className],
  );

  function swapLocations() {
    setFrom(to);
    setTo(from);
  }

  function searchFlights(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!from.trim() || !to.trim()) {
      setNotice("Choose a departure and destination to search.");
      return;
    }

    if (
      tripType === "round-trip" &&
      (!returnDate || returnDate < departureDate)
    ) {
      setNotice("Choose a return date on or after your departure date.");
      return;
    }

    const params = new URLSearchParams({
      from: from.trim(),
      to: to.trim(),
      departure: departureDate,
      tripType,
      travellers: String(travellers),
      cabin: className,
    });

    if (tripType === "round-trip") params.set("return", returnDate);
    setNotice(
      `Flight search ready: ${from} to ${to} · ${departureDate}${tripType === "round-trip" ? ` to ${returnDate}` : ""}.`,
    );
    // Connect this query to the flight-results route/API when that endpoint is ready.
    console.info("Flight search parameters:", params.toString());
  }

  return (
    <main className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <Header />

      <div className="relative z-10">
        <div className="bg-[#17172f] text-white">
          <div className="mx-auto max-w-[1180px] px-5 pb-28 pt-12 lg:px-8">
            <p className="text-sm font-semibold text-white/65">
              Why pay more to fly?{" "}
            </p>
            <h1 className="mt-3 max-w-[530px] text-3xl font-extrabold leading-tight tracking-[-0.04em] sm:text-5xl">
              Book flights across Kenya and beyond at the best fares
            </h1>
          </div>
        </div>
      </div>

      <section
        className="relative z-20 mx-auto -mt-20 max-w-[1180px] px-4 pb-12 lg:px-8"
        aria-label="Search flights"
      >
        <div className="rounded-2xl border border-[#e9edf3] bg-white p-4 shadow-[0_24px_48px_-24px_rgba(15,23,42,0.28)] sm:p-6 lg:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#ea0c6a]">
                Find your flight
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-[-0.04em] text-[#0f172a]">
                Where would you like to go?
              </h2>
            </div>

            <div
              className="inline-flex rounded-full bg-[#f1f5f9] p-1"
              role="group"
              aria-label="Trip type"
            >
              <button
                type="button"
                onClick={() => setTripType("one-way")}
                aria-pressed={tripType === "one-way"}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  tripType === "one-way"
                    ? "bg-white text-[#ea0c6a] shadow-sm"
                    : "text-[#64748b] hover:text-[#0f172a]"
                }`}
              >
                One way
              </button>
              <button
                type="button"
                onClick={() => setTripType("round-trip")}
                aria-pressed={tripType === "round-trip"}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  tripType === "round-trip"
                    ? "bg-white text-[#ea0c6a] shadow-sm"
                    : "text-[#64748b] hover:text-[#0f172a]"
                }`}
              >
                Return
              </button>
            </div>
          </div>

          <form onSubmit={searchFlights}>
            <div className="grid gap-3 lg:grid-cols-[1.1fr_auto_1.1fr_1fr_1fr_1.15fr] lg:items-stretch">
              <label className="group flex min-w-0 flex-col rounded-xl border border-[#dbe2ea] px-4 py-3 transition hover:border-[#ea0c6a] focus-within:border-[#ea0c6a] focus-within:ring-2 focus-within:ring-[#ea0c6a]/10">
                <span className="mb-1 text-xs font-semibold text-[#64748b]">
                  From
                </span>
                <input
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  list="flight-airports"
                  autoComplete="off"
                  placeholder="City or airport"
                  aria-label="Departure city or airport"
                  className="w-full min-w-0 bg-transparent text-lg font-extrabold text-[#0f172a] outline-none placeholder:text-[#b7c3d3]"
                />
                <span className="mt-1 text-[11px] text-[#94a3b8]">
                  Leaving from
                </span>
              </label>

              <div className="flex items-center justify-center lg:px-0">
                <button
                  type="button"
                  onClick={swapLocations}
                  aria-label="Swap departure and destination"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#dbe2ea] bg-white text-[#ea0c6a] shadow-sm transition hover:border-[#ea0c6a] hover:bg-[#fff5f8]"
                >
                  <SwapIcon className="h-4 w-4" />
                </button>
              </div>

              <label className="group flex min-w-0 flex-col rounded-xl border border-[#dbe2ea] px-4 py-3 transition hover:border-[#ea0c6a] focus-within:border-[#ea0c6a] focus-within:ring-2 focus-within:ring-[#ea0c6a]/10">
                <span className="mb-1 text-xs font-semibold text-[#64748b]">
                  To
                </span>
                <input
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  list="flight-airports"
                  autoComplete="off"
                  placeholder="City or airport"
                  aria-label="Arrival city or airport"
                  className="w-full min-w-0 bg-transparent text-lg font-extrabold text-[#0f172a] outline-none placeholder:text-[#b7c3d3]"
                />
                <span className="mt-1 text-[11px] text-[#94a3b8]">
                  Going to
                </span>
              </label>

              <label className="flex min-w-0 flex-col rounded-xl border border-[#dbe2ea] px-4 py-3 transition hover:border-[#ea0c6a] focus-within:border-[#ea0c6a] focus-within:ring-2 focus-within:ring-[#ea0c6a]/10">
                <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#64748b]">
                  <CalendarIcon className="h-3.5 w-3.5" /> Departure
                </span>
                <input
                  type="date"
                  min={today}
                  value={departureDate}
                  onChange={(event) => {
                    setDepartureDate(event.target.value);
                    if (returnDate && event.target.value > returnDate)
                      setReturnDate("");
                  }}
                  aria-label="Departure date"
                  className="w-full min-w-0 bg-transparent text-sm font-bold text-[#0f172a] outline-none"
                />
                <span className="mt-1 text-[11px] text-[#94a3b8]">
                  Choose departure
                </span>
              </label>

              <div className="flex min-w-0 flex-col rounded-xl border border-[#dbe2ea] px-4 py-3 transition hover:border-[#ea0c6a]">
                <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#64748b]">
                  <CalendarIcon className="h-3.5 w-3.5" /> Return
                </span>
                {tripType === "round-trip" ? (
                  <input
                    type="date"
                    min={departureDate || today}
                    value={returnDate}
                    onChange={(event) => setReturnDate(event.target.value)}
                    aria-label="Return date"
                    className="w-full min-w-0 bg-transparent text-sm font-bold text-[#0f172a] outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setTripType("round-trip")}
                    className="h-6 text-left text-sm font-extrabold text-[#ea0c6a] hover:underline"
                  >
                    + Add return
                  </button>
                )}
                <span className="mt-1 text-[11px] text-[#94a3b8]">
                  {tripType === "round-trip"
                    ? "Choose return date"
                    : "Book both ways together"}
                </span>
              </div>

              <div className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => setTravellerMenuOpen((open) => !open)}
                  aria-expanded={travellerMenuOpen}
                  aria-haspopup="dialog"
                  className="flex min-h-full w-full items-center justify-between gap-2 rounded-xl border border-[#dbe2ea] px-4 py-3 text-left transition hover:border-[#ea0c6a]"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#64748b]">
                      Travellers &amp; class
                    </span>
                    <span className="mt-1 block truncate text-sm font-extrabold text-[#0f172a]">
                      {searchLabel}
                    </span>
                  </span>
                  <ChevronDownIcon
                    className={`h-4 w-4 shrink-0 text-[#64748b] transition ${travellerMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {travellerMenuOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[min(290px,calc(100vw-48px))] rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_18px_45px_-18px_rgba(15,23,42,0.35)]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-extrabold text-[#0f172a]">
                          Travellers
                        </p>
                        <p className="text-xs text-[#64748b]">
                          Adults and children
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setTravellers((count) => Math.max(1, count - 1))
                          }
                          disabled={travellers <= 1}
                          aria-label="Remove traveller"
                          className="grid h-8 w-8 place-items-center rounded-full border border-[#dbe2ea] font-bold text-[#334155] disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="w-4 text-center text-sm font-extrabold">
                          {travellers}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setTravellers((count) => Math.min(9, count + 1))
                          }
                          disabled={travellers >= 9}
                          aria-label="Add traveller"
                          className="grid h-8 w-8 place-items-center rounded-full border border-[#dbe2ea] font-bold text-[#334155] disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <label className="mt-4 block">
                      <span className="mb-1 block text-xs font-semibold text-[#64748b]">
                        Cabin class
                      </span>
                      <select
                        value={className}
                        onChange={(event) => setClassName(event.target.value)}
                        className="h-10 w-full rounded-lg border border-[#dbe2ea] bg-white px-3 text-sm font-semibold text-[#0f172a] outline-none focus:border-[#ea0c6a]"
                      >
                        <option>Economy</option>
                        <option>Premium Economy</option>
                        <option>Business</option>
                        <option>First Class</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => setTravellerMenuOpen(false)}
                      className="mt-4 w-full rounded-lg bg-[#17172f] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#252548]"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            </div>

            <datalist id="flight-airports">
              <option value="Nairobi (NBO)" />
              <option value="Mombasa (MBA)" />
              <option value="Kisumu (KIS)" />
              <option value="Eldoret (EDL)" />
              <option value="Malindi (MYD)" />
              <option value="Zanzibar (ZNZ)" />
              <option value="Kampala (EBB)" />
              <option value="Dubai (DXB)" />
              <option value="London (LHR)" />
              <option value="Amsterdam (AMS)" />
              <option value="New York (JFK)" />
              <option value="Rome (FCO)" />
            </datalist>

            <div className="mt-5 flex flex-col gap-4 border-t border-[#edf0f4] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#64748b]">
                  Popular:
                </span>
                {[
                  "Mombasa (MBA)",
                  "Kisumu (KIS)",
                  "Diani (UKA)",
                  "Eldoret (EDL)",
                  "London (LHR)",
                ].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setTo(city)}
                    className="rounded-full border border-[#e2e8f0] px-3 py-1.5 text-[11px] font-semibold text-[#475569] transition hover:border-[#ea0c6a] hover:bg-[#fff5f8] hover:text-[#ea0c6a]"
                  >
                    {city}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[linear-gradient(93deg,#ec2471,#cf2264_55%,#a81950)] px-8 text-sm font-extrabold uppercase tracking-[0.08em] text-white shadow-[0_10px_22px_-8px_rgba(207,34,100,0.6)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(207,34,100,0.55)]"
              >
                <SearchIcon className="h-4 w-4" />
                Search flights
              </button>
            </div>

            {notice && (
              <p
                role="status"
                className="mt-4 rounded-lg bg-[#fff5f8] px-4 py-3 text-sm font-semibold text-[#9d174d]"
              >
                {notice}
              </p>
            )}
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 pb-12 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div className="flex min-h-[170px] flex-col justify-between rounded-2xl bg-[#17172f] p-6 text-white">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#f7b6cc]">
                Travel smarter
              </p>
              <h2 className="mt-2 max-w-[280px] text-2xl font-extrabold tracking-[-0.04em]">
                Get the BuuPass app
              </h2>
              <p className="mt-2 text-xs leading-5 text-white/65">
                Manage every trip from your phone and get updates wherever you
                go.
              </p>
            </div>
            <img
              src="/images/app/play-market.webp"
              alt="Get it on Google Play"
              className="mt-5 h-9 w-fit object-contain"
            />
          </div>
          {[
            "/images/banners/banner-1.webp",
            "/images/banners/banner-2.webp",
          ].map((image, index) => (
            <a
              href="#"
              key={image}
              className="group relative min-h-[170px] overflow-hidden rounded-2xl"
            >
              <img
                src={image}
                alt={`BuuPass flight offer ${index + 1}`}
                className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
              <span className="absolute bottom-5 left-5 text-white">
                <b className="block text-lg font-extrabold">
                  {index === 0
                    ? "Fly more, spend less"
                    : "Your next adventure awaits"}
                </b>
                <small className="text-xs font-semibold text-white/80">
                  Explore BuuPass offers
                </small>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 pb-12 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [
              "/images/features/payments.webp",
              "Flexible payments",
              "Pay with M-pesa, Airtel, credit cards or bank transfers. We have you fully covered.",
            ],
            [
              "/images/features/support.webp",
              "Great customer care",
              "Get excellent customer service available 8:00 AM to 10:00 PM, via phone, chat or email.",
            ],
            [
              "/images/features/convenience.webp",
              "Best prices",
              "We are comparing hundreds travel websites to find best price for you.",
            ],
          ].map(([image, title, copy]) => (
            <article
              key={title}
              className="flex gap-4 rounded-2xl border border-[#e9edf3] bg-white p-5"
            >
              <img
                src={image}
                alt=""
                className="h-12 w-12 rounded-xl object-cover"
              />
              <div>
                <h2 className="text-sm font-extrabold">{title}</h2>
                <p className="mt-1 text-xs leading-5 text-[#64748b]">{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1180px] px-5 pb-16 lg:px-8">
        <div className="mb-7 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-[-0.04em]">
              Popular destinations
            </h2>
            <p className="mt-1 text-sm text-[#64748b]">
              Save your money with our best offers
            </p>
          </div>
          <Link href="#routes" className="text-sm font-extrabold text-brand">
            Explore routes
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {destinations.map((destination) => (
            <button
              key={destination.name}
              type="button"
              onClick={() => setTo(destination.name)}
              className="group relative aspect-[1.18] overflow-hidden rounded-2xl text-left"
            >
              <img
                src={destination.image}
                alt={`Flights to ${destination.name}`}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <span className="absolute bottom-4 left-4 text-white">
                <b className="block text-lg font-extrabold">
                  {destination.name}
                </b>
                <small className="text-[11px] font-bold text-white/75">
                  {destination.code}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section id="routes" className="bg-white py-16">
        <div className="mx-auto max-w-[1180px] px-5 lg:px-8">
          <div className="max-w-[650px]">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-brand">
              Flight routes
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.05em]">
              Book cheap flights in Kenya and across Africa
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#64748b]">
              Compare Kenya Airways, Jambojet, Safarilink, Skyward Express,
              Airkenya and international airlines in one search. Pay with
              M-Pesa, Airtel Money or card and get your e-ticket instantly.
            </p>
          </div>
          <div className="mt-8 flex gap-2 border-b border-[#edf0f4] pb-3">
            <button
              onClick={() => setActiveRouteTab("domestic")}
              className={`rounded-full px-4 py-2 text-[12px] font-extrabold ${activeRouteTab === "domestic" ? "bg-[#fdf2f8] text-brand" : "text-[#64748b] hover:bg-[#f8fafc]"}`}
            >
              Domestic flights{" "}
              <span className="ml-1 rounded-full bg-[#f1f5f9] px-1.5 py-0.5">
                10
              </span>
            </button>
            <button
              onClick={() => setActiveRouteTab("international")}
              className={`rounded-full px-4 py-2 text-[12px] font-extrabold ${activeRouteTab === "international" ? "bg-[#fdf2f8] text-brand" : "text-[#64748b] hover:bg-[#f8fafc]"}`}
            >
              East Africa &amp; international{" "}
              <span className="ml-1 rounded-full bg-[#f1f5f9] px-1.5 py-0.5">
                7
              </span>
            </button>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {(activeRouteTab === "domestic" ? routes : internationalRoutes).map(
              ([fromCity, toCity, fromCode, toCode, duration, distance]) => (
                <Link
                  href={`/flights/${routeSlug(fromCity)}-to-${routeSlug(toCity)}`}
                  key={`${fromCity}-${toCity}`}
                  className="group rounded-2xl border border-[#e9edf3] p-4 transition hover:-translate-y-0.5 hover:border-[#f1a6c4] hover:shadow-[0_12px_24px_-20px_rgba(15,23,42,0.4)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold">{fromCode}</span>
                    <PlaneIcon className="h-4 w-4 text-brand transition-transform group-hover:translate-x-1" />
                    <span className="text-sm font-extrabold">{toCode}</span>
                  </div>
                  <p className="mt-3 text-[13px] font-extrabold text-[#334155]">
                    {fromCity} to {toCity} flights
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#94a3b8]">
                    {duration} Â· {distance}
                  </p>
                </Link>
              ),
            )}
          </div>
        </div>
      </section>

      <footer className="bg-[#17172f] py-12 text-white">
        <div className="mx-auto grid max-w-[1180px] gap-9 px-5 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <Link
              href="/"
              className="text-lg font-extrabold tracking-[-0.05em]"
            >
              BuuPass
            </Link>
            <p className="mt-3 text-xs leading-5 text-white/55">
              Book buses, flights, hotels and tours in Kenya.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              The company
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <a className="block hover:text-white" href="#">
                About the Company
              </a>
              <a className="block hover:text-white" href="#">
                Contact us
              </a>
              <a className="block hover:text-white" href="#">
                Terms &amp; Conditions
              </a>
              <a
                className="block hover:text-white"
                href="https://blog.buupass.com/"
              >
                Blog
              </a>
            </div>
          </div>
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              Popular flights
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-mombasa"
              >
                Nairobi - Mombasa
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-kisumu"
              >
                Nairobi - Kisumu
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-dubai"
              >
                Nairobi - Dubai
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-london"
              >
                Nairobi - London
              </Link>
            </div>
          </div>
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              Our products
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <a className="block hover:text-white" href="#">
                BMS
              </a>
              <a className="block hover:text-white" href="#">
                Car hire
              </a>
              <a className="block hover:text-white" href="#">
                Parcel
              </a>
              <a className="block hover:text-white" href="#">
                Booking APIs
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
