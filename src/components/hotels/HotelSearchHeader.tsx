"use client";

import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import {
  CalendarIcon,
  MapPinIcon,
  SearchIcon,
} from "@/components/icons";
import { addDaysValue, nightsBetween, todayValue } from "@/lib/format";

interface HotelSearchHeaderProps {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  adults: number;
  childCount: number;
  nationality?: string;
}

const POPULAR = ["Nairobi", "Mombasa", "Diani", "Kisumu", "Nakuru"];
const PAYMENTS = [
  { name: "M-Pesa", src: "/images/brands/mpesa.webp" },
  { name: "Airtel Money", src: "/images/brands/airtel.webp" },
  { name: "Visa", src: "/images/brands/visa.png" },
];

function formatDesktopDate(value: string) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).replace(",", "");
}

export default function HotelSearchHeader({
  destination,
  checkIn,
  checkOut,
  rooms,
  adults,
  childCount,
  nationality,
}: HotelSearchHeaderProps) {
  const router = useRouter();
  const { openAuth } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const section = sectionRef.current;
      if (!section) return;
      setStuck(section.getBoundingClientRect().top <= 64);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const [formDestination, setFormDestination] = useState(destination);
  const [formCheckIn, setFormCheckIn] = useState(checkIn ?? todayValue());
  const [formCheckOut, setFormCheckOut] = useState(
    checkOut ?? addDaysValue(todayValue(), 1),
  );
  const [formAdults, setFormAdults] = useState(adults);
  const [formChildren, setFormChildren] = useState(childCount);
  const [formRooms, setFormRooms] = useState(rooms);
  const [formNationality, setFormNationality] = useState(nationality);
  const [searchError, setSearchError] = useState("");

  const handleSearch = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSearchError("");

      const dest = formDestination.trim();
      if (!dest) {
        setSearchError("Enter a destination to search.");
        return;
      }

      if (!formCheckIn || !formCheckOut) {
        setSearchError("Choose your check-in and check-out dates.");
        return;
      }

      if (formCheckOut <= formCheckIn) {
        setSearchError("Check-out must be after check-in.");
        return;
      }

      if (formAdults < 1 || formRooms < 1 || formChildren < 0) {
        setSearchError("Enter valid guest and room counts.");
        return;
      }

      const params = new URLSearchParams();
      params.set("destination", dest);
      params.set("checkIn", formCheckIn);
      params.set("checkOut", formCheckOut);
      params.set("rooms", String(formRooms));
      params.set("adults", String(formAdults));
      params.set("children", String(formChildren));
      params.set("nationality", formNationality ?? "Kenya");

      router.push(`/hotels/search?${params.toString()}`);
    },
    [
      router,
      formDestination,
      formCheckIn,
      formCheckOut,
      formAdults,
      formChildren,
      formRooms,
      formNationality,
    ],
  );

  return (
    <>
      <header className="w-full border-b border-gray-200 bg-white shadow-sm sticky top-0 z-50 mb-0">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 items-center px-4 sm:px-6 lg:px-8">
          <Link
            href="#"
            aria-label="BuuPass Hotels homepage"
            className="relative inline-flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-buupass-primary focus:ring-offset-2 rounded-md p-1 h-full"
          >
            <Image
              src="/images/brand/buupass-wordmark.svg"
              alt="BuuPass"
              width={104}
              height={32}
              className="h-auto w-[104px]"
            />
            <span className="relative inline-flex items-center h-full text-xl font-bold text-[#CF2264] border-b-3 border-[#CF2264] pb-1">
              Hotels
            </span>
          </Link>

          <div className="ml-6 hidden items-center gap-8 md:flex">
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-[#CF2264] transition-colors duration-200"
            >
              Buses
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-[#CF2264] transition-colors duration-200"
            >
              Trains
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-[#CF2264] transition-colors duration-200"
            >
              Flights
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-[#CF2264] transition-colors duration-200"
            >
              Tours
            </Link>
          </div>
          <div className="ml-auto flex items-center">
            <button
              type="button"
              onClick={openAuth}
              aria-label="Manage my account"
              className="inline-flex items-center h-full px-3 py-1 text-sm font-semibold text-gray-700 hover:text-[#CF2264] hover:bg-[#FFF0F5] rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-buupass-primary focus:ring-offset-2"
            >
              Manage my account
            </button>
          </div>
        </nav>
      </header>

      {/* Search section at base of header */}
      <section
        ref={sectionRef}
        role="search"
        className={`search-section ${stuck ? "search-section--stuck" : ""}`}
      >
        <div className="search-wrapper search-wrapper--desktop">
          <form noValidate className="search-body mb-0" onSubmit={handleSearch}>
            <div className="search-surface search-surface--shared mb-0">
              <div className="search-bar search-bar--desktop">
                {/* Location field */}
                <div className="field--location relative flex-1 min-w-0 group">
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10">
                    <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                      <MapPinIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="field__content">
                    <span className="field__label">Where are you staying?</span>
                    <div className="field__control flex items-center gap-2">
                      <span className="desktop-location-summary" aria-hidden="true">{formDestination || "Where are you staying?"}</span>
                      <input
                        type="text"
                        autoComplete="off"
                        role="searchbox"
                        placeholder="City, area or hotel name"
                        value={formDestination}
                        onChange={(event) => setFormDestination(event.target.value)}
                        className="desktop-location-input peer w-full bg-transparent pl-9 pr-8 text-sm text-gray-900 outline-none placeholder:text-slate-400"
                      />
                      {formDestination.trim() && (
                        <button
                          type="button"
                          onClick={() => setFormDestination("")}
                          aria-label="Clear destination"
                          className="text-gray-400 hover:text-[#EA0C6A] focus:outline-none"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5" aria-hidden="true">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <span className="search-bar__divider" aria-hidden="true" />

                {/* Check-in & Check-out */}
                <div className="field--dates relative flex-1 min-w-0 group">
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10">
                    <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                      <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="field__content">
                    <span className="field__label field__label--dates">
                      Check-in &amp; Check-out
                      {formCheckIn && formCheckOut && (
                        <span className="nights-badge">
                          {nightsBetween(formCheckIn, formCheckOut)} night{nightsBetween(formCheckIn, formCheckOut) !== 1 ? "s" : ""}
                        </span>
                      )}
                    </span>
                    <div className="field__control flex items-center gap-2">
                      <span className="desktop-date-summary" aria-hidden="true">
                        {formatDesktopDate(formCheckIn)} - {formatDesktopDate(formCheckOut)}
                      </span>
                      <input
                        type="date"
                        value={formCheckIn}
                        onChange={(event) => {
                          setFormCheckIn(event.target.value);
                          if (event.target.value && (!formCheckOut || event.target.value >= formCheckOut)) {
                            setFormCheckOut("");
                          }
                        }}
                        className="peer flex-1 bg-transparent pl-9 pr-3 text-sm text-gray-900 outline-none cursor-pointer"
                      />
                      <span className="w-px h-4 bg-gray-200 mx-1" aria-hidden="true" />
                      <input
                        type="date"
                        value={formCheckOut}
                        onChange={(event) => setFormCheckOut(event.target.value)}
                        className="peer flex-1 bg-transparent pl-2 pr-3 text-sm text-gray-900 outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <span className="search-bar__divider" aria-hidden="true" />

                {/* Guests */}
                <div className="field--guests relative min-w-[150px] group">
                  <div className="field__content">
                    <span className="field__label">Guests</span>
                    <div className="field__control flex items-center gap-1.5">
                      <span className="desktop-guests-summary" aria-hidden="true">
                        {formAdults} Adult{formAdults !== 1 ? "s" : ""} · {formChildren} Child{formChildren !== 1 ? "ren" : ""} · {formRooms} Room
                      </span>
                      <div className="desktop-guests-controls flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={formAdults}
                          onChange={(event) => setFormAdults(Math.max(1, Number(event.target.value) || 1))}
                          className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                        />
                        <span className="text-gray-500 text-[10px]">Adult</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          value={formChildren}
                          onChange={(event) => setFormChildren(Math.max(0, Number(event.target.value) || 0))}
                          className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                        />
                        <span className="text-gray-500 text-[10px]">Child</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={formRooms}
                          onChange={(event) => setFormRooms(Math.max(1, Number(event.target.value) || 1))}
                          className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                        />
                        <span className="text-gray-500 text-[10px]">Room</span>
                      </div>
                    </div>
                  </div>
                </div>

                <span className="search-bar__divider" aria-hidden="true" />

                {/* Nationality */}
                <div className="field--nationality relative min-w-[110px] group">
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10">
                    <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-2.5 h-2.5" aria-hidden="true">
                        <circle cx="12" cy="18" r="3" />
                        <line x1="12" y1="3" x2="12" y2="13" />
                      </svg>
                    </div>
                  </div>
                  <div className="field__content">
                    <span className="field__label">Nationality</span>
                    <div className="field__control">
                      <select
                        value={formNationality}
                        onChange={(event) => setFormNationality(event.target.value)}
                        className="w-full bg-transparent pl-7 pr-3 text-sm text-gray-900 outline-none cursor-pointer"
                      >
                        <option>Kenya</option>
                        <option>United States</option>
                        <option>United Kingdom</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* CTA */}
                <button
                  type="submit"
                  className="field--cta search-btn px-6 py-3 text-sm font-bold text-white bg-[#EA0C6A] rounded-lg shadow-lg hover:bg-[#CF2264] transition whitespace-nowrap"
                >
                  <SearchIcon className="mr-2" aria-hidden="true" />
                  <span>Search</span>
                </button>
              </div>

              {/* Mobile: stacked search card */}
              <div className="search-bar search-bar--mobile">
                  {/* Location field */}
                  <div className="relative group">
                    <div className="absolute left-2 top-1/2 -translate-y-1/2 z-10">
                      <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                        <MapPinIcon className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="field__content">
                      <span className="field__label">Where are you staying?</span>
                      <div className="field__control flex items-center gap-2">
                        <input
                          type="text"
                          autoComplete="off"
                          role="searchbox"
                          placeholder="City, area or hotel name"
                          value={formDestination}
                          onChange={(event) => setFormDestination(event.target.value)}
                          className="peer w-full bg-transparent pl-9 pr-8 text-sm text-gray-900 outline-none placeholder:text-slate-400"
                        />
                        {formDestination.trim() && (
                          <button
                            type="button"
                            onClick={() => setFormDestination("")}
                            aria-label="Clear destination"
                            className="text-gray-400 hover:text-[#EA0C6A] focus:outline-none"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5" aria-hidden="true">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Check-in */}
                    <div className="relative group">
                      <div className="absolute left-2 top-1/2 -translate-y-1/2 z-10">
                        <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                          <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      </div>
                      <div className="field__content">
                        <span className="field__label field__label--dates">Check-in</span>
                        <div className="field__control">
                          <input
                            type="date"
                            value={formCheckIn}
                            onChange={(event) => {
                              setFormCheckIn(event.target.value);
                              if (event.target.value && (!formCheckOut || event.target.value >= formCheckOut)) {
                                setFormCheckOut("");
                              }
                            }}
                            className="peer w-full bg-transparent pl-8 pr-3 text-sm text-gray-900 outline-none cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Check-out */}
                    <div className="relative group">
                      <div className="absolute left-2 top-1/2 -translate-y-1/2 z-10">
                        <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FFF0F6] text-[#CF2264]">
                          <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      </div>
                      <div className="field__content">
                        <span className="field__label field__label--dates">Check-out</span>
                        <div className="field__control">
                          <input
                            type="date"
                            value={formCheckOut}
                            onChange={(event) => setFormCheckOut(event.target.value)}
                            className="peer w-full bg-transparent pl-8 pr-3 text-sm text-gray-900 outline-none cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Guests */}
                  <div className="relative group">
                    <div className="field__content">
                      <span className="field__label">Guests</span>
                      <div className="field__control flex items-center gap-1.5">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            value={formAdults}
                            onChange={(event) => setFormAdults(Math.max(1, Number(event.target.value) || 1))}
                            className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                          />
                          <span className="text-gray-500 text-[10px]">Adult</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            value={formChildren}
                            onChange={(event) => setFormChildren(Math.max(0, Number(event.target.value) || 0))}
                            className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                          />
                          <span className="text-gray-500 text-[10px]">Child</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            value={formRooms}
                            onChange={(event) => setFormRooms(Math.max(1, Number(event.target.value) || 1))}
                            className="w-10 bg-transparent text-sm text-gray-900 outline-none text-center"
                          />
                          <span className="text-gray-500 text-[10px]">Room</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Nationality */}
                  <div className="relative group">
                    <div className="field__content">
                      <span className="field__label">Nationality</span>
                      <div className="field__control">
                        <select
                          value={formNationality}
                          onChange={(event) => setFormNationality(event.target.value)}
                          className="w-full bg-transparent text-sm text-gray-900 outline-none cursor-pointer"
                        >
                          <option>Kenya</option>
                          <option>United States</option>
                          <option>United Kingdom</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {searchError && (
                    <p className="field__error text-[10px] text-[#b91c1c] mt-1 block">{searchError}</p>
                  )}

                  {/* CTA */}
                  <button
                    type="submit"
                    className="search-btn search-btn--mobile w-full py-3 text-sm font-bold text-white bg-[#EA0C6A] rounded-lg shadow-lg hover:bg-[#CF2264] transition whitespace-nowrap"
                  >
                    <SearchIcon className="mr-2" aria-hidden="true" />
                    <span>Search</span>
                  </button>
              </div>

              <div className="mt-4 flex items-center justify-between flex-wrap gap-4 md:flex-nowrap md:justify-between">
                <div className="flex items-center gap-3 text-sm font-bold text-gray-600">
                  <svg className="text-yellow-500" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z" />
                  </svg> Popular:
                  {POPULAR.map((city) => (
                    <button
                      key={city}
                      type="button"
                      className="px-3 py-1 rounded-full border border-gray-200 bg-white text-gray-700 text-sm font-semibold hover:border-[#EA0C6A] hover:text-[#EA0C6A] transition"
                      onClick={() => setFormDestination(city)}
                    >
                      {city}
                    </button>
                  ))}
                </div>
                <div className="search-footer">
                  <span className="search-footer__note">
                    <svg className="text-green-600" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                      <path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm3 8H9V7a3 3 0 0 1 6 0z" />
                    </svg>
                    Pay securely with
                  </span>
                  <div className="payment-logos">
                    {PAYMENTS.map((p) => (
                      <Image key={p.name} src={p.src} alt={p.name} height={20} width={20} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}