"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { flightApi, errorMessage } from "@/lib/api";
import type { FlightSearchResult } from "@/types/api";

interface FlightSearchHeaderProps {
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  travellers: number;
  cabinClass: string;
}

const POPULAR_ROUTES = [
  { from: "Nairobi", to: "Mombasa" },
  { from: "Nairobi", to: "Kisumu" },
  { from: "Mombasa", to: "Nairobi" },
  { from: "Nairobi", to: "Eldoret" },
  { from: "Nairobi", to: "Dubai" },
  { from: "Nairobi", to: "London" },
];

const PAYMENTS = [
  { name: "M-Pesa", src: "/images/brands/mpesa.webp" },
  { name: "Airtel Money", src: "/images/brands/airtel.webp" },
  { name: "Visa", src: "/images/brands/visa.png" },
];

export default function FlightSearchHeader({
  from,
  to,
  departDate,
  returnDate,
  travellers,
  cabinClass,
}: FlightSearchHeaderProps) {
  const [result, setResult] = useState<FlightSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await flightApi.search(
        {
          from,
          to,
          departDate,
          returnDate,
          travellers,
          cabinClass,
        },
        undefined,
      );
      setResult(data);
    } catch (cause) {
      setError(errorMessage(cause, "Unable to search flights. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <header className="w-full border-b border-gray-200 bg-white shadow-sm sticky top-0 z-50 mb-0">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 items-center px-4 sm:px-6 lg:px-8">
          <Link
            href="#"
            aria-label="BuuPass Flights homepage"
            className="relative inline-flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-buupass-primary focus:ring-offset-2 rounded-md p-1 h-full"
          >
            <Image
              src="https://buupassstatic.blob.core.windows.net/marketplace/assets/images/buupass_logo.png"
              alt="BuuPass"
              width={104}
              height={32}
              className="h-auto w-[104px]"
            />
            <span className="relative inline-flex items-center h-full text-xl font-bold text-black transport-active">
              Flights
            </span>
          </Link>

          <div className="ml-6 hidden items-center gap-8 md:flex">
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-buupass-primary transition-colors duration-200"
            >
              Buses
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-buupass-primary transition-colors duration-200"
            >
              Trains
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-buupass-primary transition-colors duration-200"
            >
              Flights
            </Link>
            <Link
              href="#"
              className="relative inline-flex items-center h-full text-base font-semibold text-gray-700 hover:text-buupass-primary transition-colors duration-200"
            >
              Tours
            </Link>
          </div>
        </nav>
      </header>

      {/* Search section at base of header */}
      <section role="search" className="sticky top-64 z-40 pb-0 pt-0">
        <div className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 pt-0">
          <form noValidate className="search-body mb-0">
            <div className="search-surface rounded-2xl border border-gray-200 bg-white shadow-sm p-3 md:p-4 mb-0">
              <div className="search-bar flex flex-wrap gap-4 md:gap-0">
                {/* From field */}
                <div className="relative flex-1 min-w-0 group">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-map-marker" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">From</span>
                    <div className="field__control">
                      <input
                        type="text"
                        autoComplete="off"
                        role="searchbox"
                        placeholder="From city or airport"
                        defaultValue={from}
                        className="peer w-full bg-transparent pl-12 pr-4 text-base text-gray-900 outline-none placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <span className="hidden md:block w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />

                {/* To field */}
                <div className="relative flex-1 min-w-0 group">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-map-marker" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">To</span>
                    <div className="field__control">
                      <input
                        type="text"
                        autoComplete="off"
                        role="searchbox"
                        placeholder="To city or airport"
                        defaultValue={to}
                        className="peer w-full bg-transparent pl-12 pr-4 text-base text-gray-900 outline-none placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <span className="hidden md:block w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />

                {/* Departure date field */}
                <div className="relative flex-1 min-w-0 group">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-calendar" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label field__label--dates">Departure Date</span>
                    <div className="field__control">
                      <input
                        type="date"
                        defaultValue={departDate}
                        className="peer w-full bg-transparent pl-10 pr-4 text-base text-gray-900 outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <span className="hidden md:block w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />

                {/* Return date field */}
                <div className="relative flex-1 min-w-0 group">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-calendar" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label field__label--dates">Return Date</span>
                    <div className="field__control">
                      <input
                        type="date"
                        defaultValue={returnDate}
                        className="peer w-full bg-transparent pl-10 pr-4 text-base text-gray-900 outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Travellers field */}
                <div className="relative flex-1 min-w-0 group">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-users" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">Travellers</span>
                    <div className="field__control">
                      <select
                        defaultValue={String(travellers)}
                        className="peer w-full bg-transparent pl-10 pr-4 text-base text-gray-900 outline-none cursor-pointer"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                          <option key={n} value={String(n)}>
                            {`${n} Traveller${n !== 1 ? "s" : ""}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Cabin class field */}
                <div className="relative min-w-[150px] group">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#EA0C6A]">
                    <i className="fa fa-plane" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">Cabin Class</span>
                    <div className="field__control">
                      <select defaultValue={cabinClass} className="w-full bg-transparent text-base text-gray-900 outline-none cursor-pointer">
                        <option>Economy</option>
                        <option>Premium Economy</option>
                        <option>Business</option>
                        <option>First Class</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* CTA */}
                <button type="submit" className="search-btn h-full px-6 py-4 text-sm font-bold text-white bg-[#EA0C6A] rounded-lg shadow-lg hover:bg-[#CF2264] transition">
                  <i className="fa fa-search mr-2" aria-hidden="true"></i>
                  <span>Search Flights</span>
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between flex-wrap gap-4 md:flex-nowrap md:justify-between">
                <div className="flex items-center gap-3 text-sm font-bold text-gray-600">
                  <i className="fa fa-bolt text-yellow-500"></i> Popular Routes:
                  {POPULAR_ROUTES.map((route) => (
                    <button
                      key={`${route.from}-${route.to}`}
                      type="button"
                      onClick={() => {}}
                      className="px-3 py-1 rounded-full border border-gray-200 bg-white text-gray-700 text-sm font-semibold hover:border-[#EA0C6A] hover:text-[#EA0C6A] transition"
                    >
                      {route.from} → {route.to}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-4 text-sm font-bold text-gray-600">
                  <span className="flex items-center gap-1">
                    <i className="fa fa-lock text-green-600" aria-hidden="true"></i>
                    Pay securely with
                  </span>
                  <div className="flex items-center gap-3">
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