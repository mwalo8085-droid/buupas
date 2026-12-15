"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { hotelApi } from "@/lib/api";
import type { HotelSearchResult, HotelSummary } from "@/types/api";
import Image from "next/image";

const POPULAR = ["Nairobi", "Mombasa", "Diani", "Kisumu", "Nakuru"];
const PAYMENTS = [
  { name: "M-Pesa", src: "/images/brands/mpesa.webp" },
  { name: "Airtel Money", src: "/images/brands/airtel.webp" },
  { name: "Visa", src: "/images/brands/visa.png" },
];

type Props = {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  adults: number;
  childCount: number;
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

function StarRating({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  const empty = 5 - full - (hasHalf ? 1 : 0);
  return (
    <div className="flex items-center gap-1">
      {[...Array(full)].map((_, i) => (
        <span key={i} className="text-yellow-500" aria-hidden="true">
          ★
        </span>
      ))}
      {hasHalf && <span className="text-yellow-500" aria-hidden="true">✦</span>}
      {[...Array(empty)].map((_, i) => (
        <span key={i} className="text-gray-300" aria-hidden="true">
          ★
        </span>
      ))}
    </div>
  );
}

function HotelCard({ hotel, props }: { hotel: HotelSummary; props: Props }) {
  const nights = hotel.nights ?? 1;
  return (
    <article className="relative rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden transition hover:shadow-md cursor-pointer">
      <div className="relative h-56 bg-gray-100 md:h-full w-full">
        {hotel.image ? (
          <Image
            src={hotel.image}
            alt={hotel.name}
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
          {hotel.starRating}★
        </span>
      </div>
      <div className="p-4 md:p-5 flex flex-col justify-between h-full">
        <div>
          <p className="text-sm text-gray-500">
            {hotel.city.name}
            {hotel.city.county ? `, ${hotel.city.county}` : ""}
          </p>
          <h2 className="mt-1 text-xl font-bold text-gray-900 line-clamp-2">{hotel.name}</h2>
          <p className="mt-1 text-sm text-gray-500 line-clamp-2">{hotel.address}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-700">
              ★ {hotel.starRating}-star
            </span>
            <span className="rounded-full bg-blue-50 px-2 py-1 font-semibold text-blue-700">
              {hotel.guestRating.toFixed(1)} / 10
            </span>
            <span className="text-gray-500">{hotel.reviewCount} reviews</span>
          </div>
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-gray-600">
            {hotel.description}
          </p>
          {hotel.amenities.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {hotel.amenities.slice(0, 4).map((amenity) => (
                <span
                  key={amenity}
                  className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600"
                >
                  {amenity}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs text-gray-500">Price per night</p>
            <p className="text-2xl font-bold text-[#EA0C6A]">
              {formatPrice(hotel.fromPricePerNightCents, hotel.currency)}
            </p>

          </div>
          <Link
            href={hotelDetailsUrl(hotel, props)}
            className="inline-flex items-center justify-center rounded-lg bg-[#EA0C6A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#CF2264]"
          >
            View rooms
          </Link>
        </div>
      </div>
    </article>
  );
}

function hotelDetailsUrl(hotel: HotelSummary, props: Props) {
  const params = new URLSearchParams();
  if (props.checkIn) params.set("checkIn", props.checkIn);
  if (props.checkOut) params.set("checkOut", props.checkOut);
  params.set("rooms", String(props.rooms));
  params.set("adults", String(props.adults));
  params.set("children", String(props.childCount));
  return `/hotels/${hotel.slug}?${params.toString()}`;
}

function PromoCard({ className }: { className?: string }) {
  return (
    <aside className={`relative rounded-2xl border border-green-100 bg-green-50 overflow-hidden p-6 md:p-8 flex items-center gap-6 md:gap-8 ${className ?? ""}`}>
      <span className="relative flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 text-green-600 text-xl z-10">
        📱
      </span>
      <div className="flex-1 min-w-0 z-10">
        <h3 className="text-lg font-bold text-green-700 tracking-tight">Pay your way</h3>
        <p className="text-sm text-gray-600 leading-relaxed">
          Pay in seconds with M-Pesa, Airtel Money or card. No credit card needed.
        </p>
      </div>
      <div className="flex items-center gap-4 z-10">
        {PAYMENTS.map((p) => (
          <Image key={p.name} src={p.src} alt={p.name} height={18} width={18} />
        ))}
      </div>
      <div className="absolute top-[-46px] right-[-46px] h-32 w-32 rounded-full bg-green-100 opacity-50 pointer-events-none" />
    </aside>
  );
}

export default function HotelSearchResults(props: Props) {
  const [result, setResult] = useState<HotelSearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filters, setFilters] = useState({
    price: [3000, 12486],
    sort: "price:asc",
    meal: "All",
    refundable: "all",
    stars: [] as number[],
  });

  useEffect(() => {
    const controller = new AbortController();
    async function loadHotels() {
      setLoading(true);
      setError(null);
      try {
        const data = await hotelApi.search(
          {
            destination: props.destination,
            checkIn: props.checkIn || undefined,
            checkOut: props.checkOut || undefined,
            rooms: props.rooms,
            adults: props.adults,
            children: props.childCount,
          },
          controller.signal,
        );
        setResult(data);
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(error instanceof Error ? error.message : "Unable to load hotels. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    loadHotels();
    return () => controller.abort();
  }, [props.destination, props.checkIn, props.checkOut, props.rooms, props.adults, props.childCount]);

  const hotels = result?.hotels ?? [];

  const filteredHotels = hotels.filter((hotel) => {
    const price = hotel.fromPricePerNightCents ?? 0;
    if (price < filters.price[0] || price > filters.price[1]) return false;
    if (filters.stars.length > 0 && hotel.starRating < Math.min(...filters.stars)) return false;
    return true;
  });

  const sortedHotels = [...filteredHotels].sort((a, b) => {
    const pa = a.fromPricePerNightCents ?? 0;
    const pb = b.fromPricePerNightCents ?? 0;
    if (filters.sort === "price:asc") return pa - pb;
    if (filters.sort === "price:desc") return pb - pa;
    return 0;
  });

  const nights = result?.stay?.nights ?? 1;
  const guestSummary = `${props.adults} adult${props.adults !== 1 ? "s" : ""}, ${props.childCount} child${props.childCount !== 1 ? "s" : ""}, ${props.rooms} room${props.rooms !== 1 ? "s" : ""}`;

  return (
    <section className="min-h-screen bg-gray-50">


      {/* Results header / summary */}
      <div className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-blue-700">BuuPass Hotels</p>
            <h1 className="mt-1 text-3xl font-bold text-gray-900">
              Hotels in {props.destination || "Kenya"}
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              {props.checkIn && props.checkOut
                ? `${formatDate(props.checkIn)} – ${formatDate(props.checkOut)}`
                : "Explore hotels and find your next stay"}
              {" · "}
              {props.rooms} {props.rooms === 1 ? "room" : "rooms"}
              {" · "}
              {props.adults} {props.adults === 1 ? "adult" : "adults"}
              {props.childCount > 0 ? ` · ${props.childCount} child${props.childCount !== 1 ? "s" : ""}` : ""}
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
      <main className="main-content mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8 py-8">
        <div className="content-grid">
          {/* Filters sidebar */}
          <aside className="filters-sidebar">
            <div className="filters-scroll">
              <div className="filters-container">
                <div className="filters-header">
                  <div>
                    <h2 className="filters-title">Filters</h2>
                    <p className="filters-subtitle">Filters update automatically.</p>
                  </div>
                </div>

                <div className="filter-section">
                  <h3 className="filter-title">Price Range</h3>
                  <div className="price-slider-container">
                    <div className="price-labels">
                      <span>Ksh {filters.price[0].toLocaleString()}</span>
                      <span>Ksh {filters.price[1].toLocaleString()}+</span>
                    </div>
                    <input
                      type="range"
                      min={3000}
                      max={11609}
                      value={Math.min(filters.price[1], 11609)}
                      onChange={(e) => setFilters((prev) => ({ ...prev, price: [3000, Number(e.target.value)] }))}
                      className="price-slider"
                    />
                    <p className="price-value">Up to Ksh {Math.min(filters.price[1], 11609).toLocaleString()}</p>
                  </div>
                </div>

                <div className="filter-section">
                  <h3 className="filter-title">Sort By</h3>
                  <div className="sort-options">
                    {[{ label: "Price: Low to High", value: "price:asc" }, { label: "Price: High to Low", value: "price:desc" }].map((item) => (
                      <label key={item.value} className="sort-pill">
                        <input type="radio" name="desktop-sort" value={item.value} checked={filters.sort === item.value} onChange={() => setFilters((prev) => ({ ...prev, sort: item.value }))} />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="filter-section">
                  <h3 className="filter-title">Meal Plan</h3>
                  <div className="sort-options">
                    {[{ label: "All meal plans", value: "All" }, { label: "With meal", value: "WithMeal" }, { label: "Room only", value: "RoomOnly" }].map((item) => (
                      <label key={item.value} className="sort-pill">
                        <input type="radio" name="desktop-meal-type" value={item.value} checked={filters.meal === item.value} onChange={() => setFilters((prev) => ({ ...prev, meal: item.value }))} />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="filter-section">
                  <h3 className="filter-title">Refundability</h3>
                  <div className="sort-options">
                    {[{ label: "All rates", value: "all" }, { label: "Refundable only", value: "refundable" }, { label: "Non-refundable only", value: "non_refundable" }].map((item) => (
                      <label key={item.value} className="sort-pill">
                        <input type="radio" name="desktop-refundable" value={item.value} checked={filters.refundable === item.value} onChange={() => setFilters((prev) => ({ ...prev, refundable: item.value }))} />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="filter-section">
                  <h3 className="filter-title">Hotel Rating</h3>
                  <div className="filter-options">
                    {[2, 3, 4, 5].map((stars) => (
                      <label key={stars} className="filter-checkbox">
                        <input
                          type="checkbox"
                          checked={filters.stars.includes(stars)}
                          onChange={() => setFilters((prev) => ({
                            ...prev,
                            stars: prev.stars.includes(stars) ? prev.stars.filter((value) => value !== stars) : [...prev.stars, stars],
                          }))}
                        />
                        <span>
                          {[...Array(stars)].map((_, index) => <span key={index}><i className="fa fa-star" /></span>)}
                          {stars} Stars &amp; up
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Hotels section */}
          <section className="hotels-section min-h-[600px]">
            {/* Results toolbar */}
            <div className="results-toolbar">
              <p className="text-sm font-bold text-gray-900">
                {sortedHotels.length} properties found
              </p>
              <div className="view-toggle" role="group" aria-label="Results layout">
                <button
                  type="button"
                  className={`view-toggle__btn ${view === "list" ? "view-toggle__btn--active" : ""}`}
                  onClick={() => setView("list")}
                  aria-pressed={view === "list"}
                >
                  <i className="fa fa-list" aria-hidden="true" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  className={`view-toggle__btn ${view === "grid" ? "view-toggle__btn--active" : ""}`}
                  onClick={() => setView("grid")}
                  aria-pressed={view === "grid"}
                >
                  <i className="fa fa-th-large" aria-hidden="true" />
                  <span>Grid</span>
                </button>
              </div>
            </div>

            {/* Hotels grid */}
            <div className={`hotels-grid ${view === "grid" ? "hotels-grid--grid" : "hotels-grid--list"}`}>
              {sortedHotels.map((hotel) => (
                <HotelCard key={hotel.id} hotel={hotel} props={props} />
              ))}
              <PromoCard className={view === "grid" ? "col-span-full" : ""} />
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
          <button type="button" className="flex-1 flex flex-col items-center gap-1 py-2 text-center">
            <i className="fa fa-sort-amount-asc text-[#FF4D6D]" aria-hidden="true"></i>
            <span className="text-xs font-bold text-white">Sort</span>
            <span className="text-[10px] font-medium text-white/60">Price: Low to High</span>
          </button>
          <span className="w-px h-6 bg-white/20 mx-1"></span>
          <button type="button" className="flex-1 flex flex-col items-center gap-1 py-2 text-center">
            <i className="fa fa-tag text-[#FF4D6D]" aria-hidden="true"></i>
            <span className="text-xs font-bold text-white">Price</span>
            <span className="text-[10px] font-medium text-white/60">Any price</span>
          </button>
          <span className="w-px h-6 bg-white/20 mx-1"></span>
          <button type="button" className="flex-1 flex flex-col items-center gap-1 py-2 text-center">
            <span className="relative flex h-6 w-6 items-center justify-center">
              <i className="fa fa-sliders text-[#FF4D6D]" aria-hidden="true"></i>
            </span>
            <span className="text-xs font-bold text-white">Filters</span>
            <span className="text-[10px] font-medium text-white/60">{sortedHotels.length} stays</span>
          </button>
        </div>
      </nav>
    </section>
  );
}