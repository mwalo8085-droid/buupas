import Link from "next/link";
import { formatDate, formatMoney, plural } from "@/lib/format";
import type { HotelSearchResult } from "@/types/api";

function detailHref(result: HotelSearchResult, slug: string) {
  const params = new URLSearchParams({
    rooms: String(result.guests.rooms),
    adults: String(result.guests.adults),
    children: String(result.guests.children),
  });
  if (result.stay) {
    params.set("checkIn", result.stay.checkIn);
    params.set("checkOut", result.stay.checkOut);
  }
  return `/hotels/${encodeURIComponent(slug)}?${params.toString()}`;
}

export default function HotelSearchResults({ result }: { result: HotelSearchResult }) {
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 pb-10" aria-label="Hotel search results">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[20px] font-extrabold tracking-[-0.03em] text-ink-strong">
            {plural(result.hotels.length, "stay")} {result.destination ? `in ${result.destination}` : "available"}
          </h2>
          {result.stay && (
            <p className="mt-1 text-[12.5px] font-semibold text-muted-txt">
              {formatDate(result.stay.checkIn)} – {formatDate(result.stay.checkOut)} · {plural(result.stay.nights, "night")} ·{" "}
              {plural(result.guests.rooms, "room")} · {plural(result.guests.adults, "adult")}
              {result.guests.children > 0 ? ` · ${plural(result.guests.children, "child", "children")}` : ""}
            </p>
          )}
        </div>
        <span className="text-[12px] font-semibold text-[#94a3b8]">Live availability from BuuPass Hotels</span>
      </div>

      {result.hotels.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center text-[14px] text-muted-txt">
          No stays match those dates and guests. Try different dates or fewer rooms.
        </div>
      ) : (
        <div className="space-y-4">
          {result.hotels.map((hotel) => {
            const nightly = hotel.fromPricePerNightCents;
            const stayTotal = hotel.lowestStayTotalCents;
            return (
              <article
                key={hotel.id}
                className="grid gap-0 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_10px_24px_-18px_rgba(15,23,42,0.25)] sm:grid-cols-[220px_minmax(0,1fr)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={hotel.image}
                  alt={hotel.name}
                  loading="lazy"
                  className="h-44 w-full object-cover sm:h-full"
                />
                <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#b45309]">
                        {"★".repeat(Math.max(1, hotel.starRating))}
                      </span>
                      <span className="rounded-full bg-[#f8fafc] px-2 py-0.5 text-[10.5px] font-extrabold text-[#334155]">
                        {hotel.guestRating.toFixed(1)} · {hotel.reviewCount.toLocaleString("en-KE")} reviews
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-[17px] font-extrabold text-ink-strong">{hotel.name}</h3>
                    <p className="text-[12.5px] font-semibold text-muted-txt">
                      {hotel.city.name}
                      {hotel.address ? ` · ${hotel.address}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {hotel.amenities.slice(0, 4).map((amenity) => (
                        <span key={amenity} className="rounded-full border border-line px-2 py-0.5 text-[10.5px] font-semibold text-[#475569]">
                          {amenity.replaceAll("_", " ")}
                        </span>
                      ))}
                      <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] font-semibold text-[#475569]">
                        {plural(hotel.availableRoomTypes, "room type")} available
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">
                      {stayTotal !== null ? "Stay total" : "From"}
                    </p>
                    <p className="text-[24px] font-extrabold leading-tight text-ink-strong">
                      {formatMoney(stayTotal ?? nightly ?? 0, hotel.currency)}
                    </p>
                    <p className="text-[11.5px] font-medium text-muted-txt">
                      {stayTotal !== null ? `for ${plural(hotel.nights ?? 1, "night")}` : "per night"}
                    </p>
                    <Link
                      href={detailHref(result, hotel.slug)}
                      className="mt-2 inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-[13px] font-extrabold text-white transition hover:bg-brand-dark"
                    >
                      View rooms
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
