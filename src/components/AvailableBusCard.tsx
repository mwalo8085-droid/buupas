"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/components/icons";

export interface AvailableBusTrip {
  scheduleId: string;
  operator: { id: string; name: string; rating: number; logoUrl: string | null };
  route: {
    id: string;
    from: { id: string; name: string };
    to: { id: string; name: string };
    distanceKm: number | null;
  };
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  amenities: string[];
  totalSeats: number;
  seatsAvailable: number;
}

interface AvailableBusCardProps {
  trip: AvailableBusTrip;
  bookingHref?: string;
}

const OPERATOR_LOGOS: Record<string, string> = {
  Greenline: "/images/partners/greenline.webp",
  "Easy Coach": "/images/partners/easycoach.webp",
  "MashPoa": "https://buupassclientlogos.blob.core.windows.net/logo/mashpoa.webp",
  "Teamswat Shuttle": "/images/partners/teamswat.webp",
  Climax: "/images/partners/climax.webp",
  Mozaico: "/images/partners/easycoach.webp",
};

const AMENITY_LABELS: Record<string, string> = {
  air_conditioning: "Air conditioning",
  charging_ports: "Charging ports",
  wifi: "Wi-Fi",
  recliner: "Reclining seats",
  snacks: "Refreshments",
};

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h${remainingMinutes ? ` ${remainingMinutes}m` : ""}`;
}

function formatPrice(cents: number, currency: string) {
  const amount = cents / 100;
  return `${currency === "KES" ? "KSH" : currency} ${amount.toLocaleString("en-KE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export default function AvailableBusCard({ trip, bookingHref }: AvailableBusCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_10px_24px_-18px_rgba(15,23,42,0.25)]">
      <div>
        <div>
          <div className="grid items-center gap-4 px-5 py-4 sm:grid-cols-[112px_auto_1fr_auto]">
            <div className="flex flex-col gap-2">
              <span className="grid h-16 w-[90px] place-items-center overflow-hidden rounded-xl border border-line bg-white">
                {trip.operator.logoUrl ?? OPERATOR_LOGOS[trip.operator.name] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trip.operator.logoUrl ?? OPERATOR_LOGOS[trip.operator.name]}
                    alt={trip.operator.name}
                    className="h-auto w-[90px] object-contain"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span className="text-center text-[12px] font-extrabold text-brand">
                    {trip.operator.name}
                  </span>
                )}
              </span>
              <span className="max-w-[90px] truncate text-[13px] font-bold text-ink-strong">
                {trip.operator.name}
              </span>
            </div>

            <div className="flex min-w-0 flex-col gap-0.5">
              <time className="text-[24px] font-bold leading-[26px] tabular-nums text-ink-strong">
                {formatTime(trip.departureAt)}
              </time>
              <span className="max-w-[120px] truncate text-[12.5px] text-muted-txt">
                <b className="capitalize text-[#334155]">{trip.route.from.name}</b>
              </span>
            </div>

            <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <span className="text-[12.5px] font-semibold text-[#334155]">
                {formatDuration(trip.durationMin)}
              </span>
              <span className="relative flex h-3.5 w-full items-center justify-center text-brand before:absolute before:left-0 before:right-0 before:border-t before:border-dashed before:border-brand/45">
                <span className="z-[1] h-2 w-2 rounded-full border-2 border-white bg-brand" />
              </span>
              {trip.seatsAvailable <= 5 && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11.5px] font-bold whitespace-nowrap text-red-700">
                  {trip.seatsAvailable} seat{trip.seatsAvailable === 1 ? "" : "s"} left
                </span>
              )}
            </div>

            <div className="flex min-w-0 flex-col items-end gap-0.5 text-right">
              <time className="text-[24px] font-bold leading-[26px] tabular-nums text-ink-strong">
                {formatTime(trip.arrivalAt)}
              </time>
              <span className="max-w-[120px] truncate text-[12.5px] text-muted-txt">
                <b className="capitalize text-[#334155]">{trip.route.to.name}</b>
              </span>
            </div>
          </div>
        </div>

        <aside className="flex flex-col justify-center gap-3 border-t border-line bg-[#f8fafc] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-0.5 text-left">
            <span className="whitespace-nowrap text-[24px] font-extrabold leading-[28px] tabular-nums text-ink-strong">
              <span className="mr-2 text-[13px] font-bold text-muted-txt">From</span>
              {formatPrice(trip.priceCents, trip.currency)}
            </span>
            <span className="text-[12px] text-muted-txt">per seat</span>
          </div>
          {bookingHref ? (
            <Link
              href={bookingHref}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-6 text-[15px] font-bold text-white shadow-[0_8px_20px_-10px_rgba(207,34,100,0.55)] transition hover:bg-brand-dark"
            >
              Select seat
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="flex min-h-[46px] cursor-not-allowed items-center justify-center rounded-xl bg-[#e2e8f0] px-5 text-[15px] font-bold text-[#94a3b8]"
            >
              Select seat
            </button>
          )}
        </aside>

        <div className="flex flex-wrap items-center justify-start gap-3 border-t border-[#f1f5f9] px-5 py-2 lg:col-span-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
            <span className="max-w-[280px] truncate text-[14px] font-extrabold tracking-[0.14px] text-ink-strong">
              Route {trip.route.from.name.toUpperCase()} - {trip.route.to.name.toUpperCase()}
            </span>
            {trip.amenities.slice(0, 4).map((amenity) => (
              <span key={amenity} className="flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap text-[#334155]">
                <span className="grid h-4 w-4 place-items-center rounded-full bg-green-50 text-[9px] font-black text-green-600">✓</span>
                {AMENITY_LABELS[amenity] ?? amenity.replaceAll("_", " ")}
              </span>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((open) => !open)}
            className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-bold text-brand hover:bg-brand/[0.05]"
          >
            Bus details
            <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${detailsOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        {detailsOpen && (
          <div className="border-t border-[#f1f5f9] px-5 py-4 text-[13px] text-muted-txt lg:col-span-2">
            <span className="font-bold text-ink-strong">{trip.busClass}</span>
            <span className="mx-2 text-[#cbd5e1]">·</span>
            {trip.seatsAvailable} of {trip.totalSeats} seats available
            {trip.route.distanceKm ? <><span className="mx-2 text-[#cbd5e1]">·</span>{trip.route.distanceKm} km</> : null}
          </div>
        )}
      </div>
    </article>
  );
}
