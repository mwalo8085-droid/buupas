"use client";

import Link from "next/link";
import { useState } from "react";
import { getMockFlights } from "@/lib/mock-flights";
import type { FlightSearchQuery, Flight } from "@/types/api";
import Image from "next/image";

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

type Props = {
  from: string;
  to: string;
  departDate: string;
  returnDate?: string;
  travellers: number;
  cabinClass: string;
};

function formatPrice(cents: number | null, currency: string) {
  if (cents === null) return "Price unavailable";
  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toLocaleString("en-KE")}`;
  }
}

function formatDate(value: string) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateTime: string) {
  if (!dateTime) return "";
  const date = new Date(`${dateTime}`);
  return date.toLocaleTimeString("en-KE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function FlightCard({ flight, onBook }: { flight: Flight; onBook: (flight: Flight) => void }) {
  return (
    <article className="relative rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden transition hover:shadow-md cursor-pointer">
      <div className="relative h-56 bg-gray-100 w-full overflow-hidden">
        {flight.image ? (
          <Image
            src={flight.image}
            alt={flight.airline}
            className="h-full w-full object-cover"
            fill
            sizes="(max-width: 768px) 150px, (max-width: 1024px) 260px, 260px"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-sm text-gray-400">
            No image
          </div>
        )}
        <span className="absolute top-3 left-3 bg-[#EA0C6A] text-white text-xs font-bold px-2 py-1 rounded-full">
          {flight.airlineCode}
        </span>
      </div>
      <div className="p-4 md:p-5 flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-gray-500 uppercase">
              {flight.flightNumber}
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2 py-1 text-xs text-gray-600">
              {flight.airlineCode}
            </span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-gray-900 line-clamp-1">
            {flight.airline}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {flight.origin.code} → {flight.destination.code}
          </p>
          <div className="mt-3 flex items-center gap-3 text-sm">
            <span className="flex items-center gap-1">
              <span className="text-[#EA0C6A] font-bold">{formatTime(flight.departsAt)}</span>
              <span className="text-gray-600">{flight.origin.code}</span>
            </span>
            <span className="text-[11px] text-[#94a3b8]">→</span>
            <span className="flex items-center gap-1">
              <span className="text-[#EA0C6A] font-bold">{formatTime(flight.arrivesAt)}</span>
              <span className="text-gray-600">{flight.destination.code}</span>
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
            <span className="flex items-center gap-1">
              <span className="text-gray-600">{flight.durationMin}m</span>
              <span className="text-gray-900">· {flight.seatsAvailable} seats left</span>
            </span>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs text-gray-500">Price per ticket</p>
            <p className="text-2xl font-bold text-[#EA0C6A]">
              {formatPrice(flight.priceCents, flight.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onBook(flight)}
            className="inline-flex items-center justify-center rounded-lg bg-[#EA0C6A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#CF2264]"
          >
            Book Flight (demo)
          </button>
        </div>
      </div>
    </article>
  );
}

export default function FlightSearchResults(props: Props) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filters, setFilters] = useState({
    price: [0, 500000],
  });
  const [bookingConfirmed, setBookingConfirmed] = useState<Flight | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const query: FlightSearchQuery = {
    from: props.from,
    to: props.to,
    departDate: props.departDate,
    returnDate: props.returnDate || undefined,
    travellers: props.travellers,
    cabinClass: props.cabinClass,
  };

  // Synchronous mock data — no API call, no artificial loading delay.
  const flights = getMockFlights(query);

  const filteredFlights = flights.filter((flight) => {
    const price = flight.priceCents;
    if (price < filters.price[0] || price > filters.price[1]) return false;
    return true;
  });

  const sortedFlights = [...filteredFlights].sort((a, b) => {
    const pa = a.priceCents;
    const pb = b.priceCents;
    if (sortDirection === "asc") {
      if (pa < pb) return -1;
      if (pa > pb) return 1;
    } else {
      if (pa > pb) return -1;
      if (pa < pb) return 1;
    }
    return 0;
  });

  return (
    <section className="min-h-screen bg-gray-50">
      {bookingConfirmed && (
        <div className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 py-4">
          <div className="rounded-lg bg-[#f0fdf4] border border-[#86efac] px-4 py-3">
            <p className="text-sm font-semibold text-[#166534]">
              Demo booking confirmed: {bookingConfirmed.airline} {bookingConfirmed.flightNumber} ·
              {bookingConfirmed.origin.code} → {bookingConfirmed.destination.code} ·
              {formatPrice(bookingConfirmed.priceCents, bookingConfirmed.currency)}.
            </p>
            <p className="text-xs text-[#166534]/70 mt-1">
              Sample data only — no payment was processed and no route was navigated to.
            </p>
            <button
              type="button"
              onClick={() => setBookingConfirmed(null)}
              className="mt-2 text-sm font-medium text-[#EA0C6A] hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {/* Results header / summary */}
      <div className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-blue-700">BuuPass Flights</p>
            <h1 className="mt-1 text-3xl font-bold text-gray-900">
              Flights from {props.from} to {props.to}
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              {formatDate(props.departDate)}
              {props.returnDate ? ` – ${formatDate(props.returnDate)}` : ""}
              {" · "}
              {props.travellers} traveller{props.travellers !== 1 ? "s" : ""} · {props.cabinClass}
            </p>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
          >
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
            Back to search
          </button>
        </div>
      </div>

      {/* Main content */}
      <main className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
          {/* Filters sidebar */}
          <aside className="lg:sticky lg:top-20 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-5 pb-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Filters</h2>
              <p className="text-xs text-gray-500">Filters update automatically.</p>
            </div>

            <div className="space-y-5">
              {/* Price Range */}
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-3">Price Range</h3>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Ksh {filters.price[0].toLocaleString()}</span>
                  <span>Ksh {filters.price[1].toLocaleString()}+</span>
                </div>
                <input
                  type="range"
                  min={filters.price[0]}
                  max={filters.price[1]}
                  value={filters.price[1]}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, price: [prev.price[0], Number(e.target.value)] }))
                  }
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#EA0C6A]"
                />
                <p className="mt-2 text-sm font-bold text-[#EA0C6A] text-center">
                  Up to Ksh {filters.price[1].toLocaleString()}
                </p>
              </div>
            </div>
          </aside>

          {/* Flights section */}
          <section className="min-h-[600px]">
            {/* Results toolbar */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-sm font-bold text-gray-900">
                {sortedFlights.length} flights found
              </p>
              <div className="inline-flex p-1 rounded-lg bg-gray-100 border border-gray-200">
                <button
                  type="button"
                  className={view === "list" ? "bg-white text-[#EA0C6A] shadow-sm" : "bg-transparent text-gray-600"}
                  onClick={() => setView("list")}
                  aria-pressed={view === "list"}
                >
                  <i className="fa fa-list text-sm"></i>
                  <span className="ml-1 text-xs font-bold">List</span>
                </button>
                <button
                  type="button"
                  className={view === "grid" ? "bg-white text-[#EA0C6A] shadow-sm" : "bg-transparent text-gray-600"}
                  onClick={() => setView("grid")}
                  aria-pressed={view === "grid"}
                >
                  <i className="fa fa-th-large text-sm"></i>
                  <span className="ml-1 text-xs font-bold">Grid</span>
                </button>
              </div>
            </div>

            {/* Flights grid */}
            <div className={`${view === "grid" ? "grid grid-cols-1 md:grid-cols-3 gap-6" : "space-y-6"}`}>
              {sortedFlights.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-600 text-sm">
                    No demonstration flights found for {props.from} to {props.to}. Try Nairobi → Mombasa or Nairobi → Kisumu.
                  </p>
                  <p className="text-xs text-gray-400 mt-2">Sample data only — not a live booking engine.</p>
                </div>
              ) : (
                sortedFlights.map((flight) => (
                  <FlightCard key={flight.id} flight={flight} onBook={(f) => setBookingConfirmed(f)} />
                ))
              )}
            </div>

            <div className="mt-8 flex items-center justify-center py-4">
              <div className="h-px w-full bg-gray-200" />
            </div>
          </section>
        </div>
      </main>

      {/* Mobile filter bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-998 bg-gray-900/95 backdrop-blur border-t border-white/10 px-4 pb-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSortDirection((d) => (d === "asc" ? "desc" : "asc"))}
            className="flex-1 flex flex-col items-center gap-1 py-2 text-center"
          >
            <i className="fa fa-sort-amount-asc text-[#FF4D6D]" aria-hidden="true"></i>
            <span className="text-xs font-bold text-white">Sort</span>
            <span className="text-[10px] font-medium text-white/60">
              Price: {sortDirection === "asc" ? "Low to High" : "High to Low"}
            </span>
          </button>
          <span className="w-px h-6 bg-white/20 mx-1"></span>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, price: [0, 500000] }))}
            className="flex-1 flex flex-col items-center gap-1 py-2 text-center"
          >
            <i className="fa fa-tag text-[#FF4D6D]" aria-hidden="true"></i>
            <span className="text-xs font-bold text-white">Price</span>
            <span className="text-[10px] font-medium text-white/60">Any price</span>
          </button>
          <span className="w-px h-6 bg-white/20 mx-1"></span>
          <button
            type="button"
            className="flex-1 flex flex-col items-center gap-1 py-2 text-center"
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <i className="fa fa-sliders text-[#FF4D6D]" aria-hidden="true"></i>
            </span>
            <span className="text-xs font-bold text-white">Filters</span>
            <span className="text-[10px] font-medium text-white/60">{sortedFlights.length} flights</span>
          </button>
        </div>
      </nav>
    </section>
  );
}