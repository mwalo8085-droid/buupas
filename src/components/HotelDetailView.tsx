"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { hotelApi, errorMessage } from "@/lib/api";
import { addDaysValue, formatDate, formatMoney, plural, todayValue } from "@/lib/format";
import type { HotelDetail, HotelRoom } from "@/types/api";

interface HotelDetailViewProps {
  slug: string;
  checkIn?: string;
  checkOut?: string;
  rooms: number;
  adults: number;
  childGuests: number;
}

const WHATSAPP_NUMBER = "254715763362";

function buildWhatsAppMessage(
  hotel: HotelDetail,
  room: HotelRoom,
  props: HotelDetailViewProps,
): string {
  const { checkIn, checkOut, rooms, adults, childGuests } = props;
  const stayTotal = room.stayTotalCents ?? room.pricePerNightCents;
  const currency = room.currency || "KES";
  const nights = hotel.stay?.nights ?? 1;

  return [
    "*Hotel Booking Request - BuuPass*",
    "",
    `*Hotel:* ${hotel.name}`,
    `*Location:* ${hotel.address}`,
    `*Room:* ${room.name}`,
    `*Board:* Room Only`,
    `*Check-in:* ${checkIn}`,
    `*Check-out:* ${checkOut}`,
    `*Nights:* ${nights}`,
    `*Guests:* ${adults} adult${adults !== 1 ? "s" : ""}${
      childGuests > 0 ? `, ${childGuests} child${childGuests !== 1 ? "s" : ""}`
      : ""
    }`,
    `*Rooms:* ${rooms}`,
    `*Price per night:* ${formatMoney(room.pricePerNightCents, currency)}`,
    `*Total:* ${formatMoney(stayTotal, currency)}`,
    "",
    "Please confirm availability and send payment details via M-Pesa, Airtel Money, or card.",
    "",
    "Thank you.",
  ].join("\n");
}

export default function HotelDetailView({
  slug,
  checkIn,
  checkOut,
  rooms,
  adults,
  childGuests,
}: HotelDetailViewProps) {
  const router = useRouter();
  const { user, openAuth } = useAuth();
  const [hotel, setHotel] = useState<HotelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);

  /* Sticky search form state */
  const [destination, setDestination] = useState("");
  const [formCheckIn, setFormCheckIn] = useState(() => checkIn ?? todayValue());
  const [formCheckOut, setFormCheckOut] = useState(() => checkOut ?? addDaysValue(todayValue(), 1));
  const [formAdults, setFormAdults] = useState(adults);
  const [formChildren, setFormChildren] = useState(childGuests);
  const [formRooms, setFormRooms] = useState(rooms);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    hotelApi
      .get(slug, { checkIn, checkOut, rooms, adults, children: childGuests }, controller.signal)
      .then((result) => {
        setHotel(result);
        setDestination(result.city.name);
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setLoadError(errorMessage(cause, "This hotel could not be loaded."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, checkIn, checkOut, rooms, adults, childGuests]);

  const selectedRoom: HotelRoom | null =
    hotel?.rooms.find((room) => room.id === selectedRoomId) ?? null;
  const canBook = Boolean(hotel?.stay && selectedRoom?.bookable);

  const handleWhatsAppBooking = () => {
    if (!hotel?.stay || !selectedRoom) return;

    const message = buildWhatsAppMessage(hotel, selectedRoom, {
      slug,
      checkIn,
      checkOut,
      rooms,
      adults,
      childGuests,
    });
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearchError("");

    const dest = destination.trim();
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

    if (Number(formAdults) < 1 || Number(formRooms) < 1 || Number(formChildren) < 0) {
      setSearchError("Enter valid guest and room counts.");
      return;
    }

    const params = new URLSearchParams({
      destination: dest,
      checkIn: formCheckIn,
      checkOut: formCheckOut,
      rooms: String(formRooms),
      adults: String(formAdults),
      children: String(formChildren),
    });

    router.push(`/hotels/search?${params.toString()}`);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container rounded-2xl border border-line bg-white px-6 py-16 text-center text-[14px] text-muted-txt">
          Loading hotel…
        </div>
      </main>
    );
  }

  if (loadError || !hotel) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container max-w-[560px] rounded-2xl border border-line bg-white p-8 text-center">
          <p className="text-[14px] text-muted-txt">{loadError || "Hotel not found."}</p>
          <Link href="/hotels/home" className="mt-4 inline-block text-[12px] font-bold text-brand hover:underline">
            Back to hotel search
          </Link>
        </div>
      </main>
    );
  }

  const stayTotal = selectedRoom?.stayTotalCents ?? selectedRoom?.pricePerNightCents ?? 0;
  const currency = selectedRoom?.currency || hotel.currency || "KES";

  return (
    <main className="min-h-screen bg-[#f8fafc]">
      {/* Sticky search section (desktop) */}
      <section
        role="search"
        className="sticky top-64 z-40 pb-4 md:block hidden"
      >
        <div className="mx-auto max-w-[1080px] px-4 sm:px-6 lg:px-8">
          <form noValidate className="search-body" onSubmit={handleSearch}>
            <div className="search-surface rounded-2xl border border-gray-200 bg-white shadow-sm p-4 md:p-6">
              <div className="search-bar flex items-center gap-4 md:gap-0">
                {/* Location */}
                <div className="field field--location flex-1 min-w-0 relative">
                  <span className="field__icon" aria-hidden="true">
                    <i className="fa fa-map-marker" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">Where are you staying?</span>
                    <div className="field__control">
                      <input
                        type="text"
                        autoComplete="off"
                        role="searchbox"
                        placeholder="City, area or hotel name"
                        value={destination}
                        onChange={(event) => setDestination(event.target.value)}
                        className="peer w-full bg-transparent text-base text-gray-900 outline-none placeholder:text-slate-400"
                      />
                      {searchError && <span className="field__error text-[10px] text-[#b91c1c] mt-1 block">{searchError}</span>}
                    </div>
                  </div>
                </div>
                <span className="hidden md:block field-divider w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />
                {/* Dates */}
                <div className="field field--dates flex-1 min-w-0 relative">
                  <span className="field__icon" aria-hidden="true">
                    <i className="fa fa-calendar" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label field__label--dates">Check In &amp; Check Out</span>
                    <div className="field__control">
                      <div className="inline-flex items-center gap-2">
                        <input
                          type="date"
                          value={formCheckIn}
                          onChange={(event) => {
                            setFormCheckIn(event.target.value);
                            if (event.target.value && (!formCheckOut || event.target.value >= formCheckOut)) {
                              setFormCheckOut("");
                            }
                          }}
                          className="peer w-auto bg-transparent text-base text-gray-900 outline-none cursor-pointer"
                        />
                        <input
                          type="date"
                          value={formCheckOut}
                          onChange={(event) => setFormCheckOut(event.target.value)}
                          className="peer w-auto bg-transparent text-base text-gray-900 outline-none cursor-pointer"
                        />
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                          {formCheckIn && formCheckOut
                            ? `${formatDate(formCheckIn)} – ${formatDate(formCheckOut)}`
                            : "Select dates"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <span className="hidden md:block field-divider w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />
                {/* Guests */}
                <div className="field field--guests flex-1 min-w-0 relative">
                  <span className="field__icon" aria-hidden="true">
                    <i className="fa fa-users" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">Guests</span>
                    <div className="field__control">
                      <div className="inline-flex items-center gap-2 text-xs">
                        <span className="flex items-center gap-1">
                          <label className="text-gray-500">Adults</label>
                          <input
                            type="number"
                            min="1"
                            value={formAdults}
                            onChange={(event) => setFormAdults(Math.max(1, Number(event.target.value) || 1))}
                            className="w-12 bg-transparent text-gray-900 outline-none text-center"
                          />
                        </span>
                        <span className="flex items-center gap-1">
                          <label className="text-gray-500">Children</label>
                          <input
                            type="number"
                            min="0"
                            value={formChildren}
                            onChange={(event) => setFormChildren(Math.max(0, Number(event.target.value) || 0))}
                            className="w-12 bg-transparent text-gray-900 outline-none text-center"
                          />
                        </span>
                        <span className="flex items-center gap-1">
                          <label className="text-gray-500">Rooms</label>
                          <input
                            type="number"
                            min="1"
                            value={formRooms}
                            onChange={(event) => setFormRooms(Math.max(1, Number(event.target.value) || 1))}
                            className="w-12 bg-transparent text-gray-900 outline-none text-center"
                          />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <span className="hidden md:block field-divider w-px h-[36px] bg-gray-200 mx-1" aria-hidden="true" />
                {/* Nationality */}
                <div className="field field--nationality min-w-[150px] relative">
                  <span className="field__icon" aria-hidden="true">
                    <i className="fa fa-globe" aria-hidden="true"></i>
                  </span>
                  <div className="field__content">
                    <span className="field__label">Nationality</span>
                    <div className="field__control">
                      <select defaultValue="Kenya" className="w-full bg-transparent text-base text-gray-900 outline-none cursor-pointer">
                        <option>Kenya</option>
                        <option>United States</option>
                        <option>United Kingdom</option>
                      </select>
                    </div>
                  </div>
                </div>
                <button type="submit" className="search-btn h-full px-6 py-4 text-sm font-bold text-white bg-[#EA0C6A] rounded-lg shadow-lg hover:bg-[#CF2264] transition">
                  <i className="fa fa-search mr-2" aria-hidden="true"></i>
                  <span>Search</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      <div className="bp-container pt-6">
        {/* Hotel Header Section */}
        <section className="relative h-[240px] overflow-hidden bg-[#17172f] lg:h-[320px]">
          <img src={hotel.image} alt={hotel.name} className="absolute inset-0 h-full w-full object-cover opacity-80" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="bp-container relative flex h-full flex-col justify-end pb-6 text-white">
            <Link href="/hotels/home" className="mb-auto mt-4 w-fit text-[12px] font-bold text-white/80 hover:text-white">
              ← Back to hotel search
            </Link>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/70">
                  {hotel.city.name}
                </p>
                <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.04em] lg:text-[36px]">
                  {hotel.name}
                </h1>
                <p className="mt-1 text-[12.5px] font-semibold text-white/80">{hotel.address}</p>
              </div>
              <div className="rounded-xl bg-white/95 px-3 py-2 text-[#0f172a]">
                <p className="text-[16px] font-extrabold">{hotel.guestRating.toFixed(1)} / 5</p>
                <p className="text-[10.5px] font-semibold text-[#64748b]">
                  {hotel.reviewCount.toLocaleString("en-KE")} reviews
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Map Card */}
        <section className="mt-6">
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="map-card flex items-center gap-4 px-4 py-3 rounded-xl border border-gray-200 bg-white text-decoration-none"
          >
            <span className="map-card__thumb flex-shrink-0 w-24 h-16 rounded-lg bg-gray-100 overflow-hidden">
              <img
                src={`https://tile.openstreetmap.org/15/19735/16499.png`}
                alt={hotel.name}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl text-[#EA0C6A]">
                <i className="fa fa-map-marker" aria-hidden="true"></i>
              </span>
            </span>
            <span className="map-card__info flex-1 min-w-0">
              <span className="map-card__title text-sm font-bold text-[#0f172a]">{hotel.city.name}</span>
              <span className="map-card__address text-xs text-[#64748b] line-clamp-2">{hotel.address}</span>
            </span>
            <span className="map-card__link text-sm font-bold text-[#EA0C6A]">See on Map</span>
          </a>
        </section>

        {/* About Section */}
        <section className="mt-6">
          <h3 className="overview-section__title text-lg font-bold text-ink-strong mb-3">
            About this hotel
          </h3>
          <div className="overview-section__clamp">
            <p className="text-sm text-[#475569] leading-6">
              {hotel.description}
            </p>
          </div>
          {hotel.description.length > 150 && (
            <button
              type="button"
              onClick={() => setShowMore(!showMore)}
              className="overview-section__more mt-2 inline-flex items-center gap-1 px-0 py-0 border-none bg-none text-[12px] font-bold text-[#EA0C6A] cursor-pointer hover:text-[#a81950]"
            >
              <span className="overview-section__ellipsis text-[#475569]">…</span>
              Read more
            </button>
          )}
        </section>

        {/* Amenities Strip */}
        <section className="mt-6">
          <h3 className="amenities-strip__title text-lg font-bold text-ink-strong mb-3">
            Amenities
          </h3>
          <div className="amenities-strip__row flex flex-wrap items-center gap-4 md:gap-6">
            {hotel.amenities.map((amenity) => (
              <span key={amenity} className="amenities-strip__item inline-flex items-center gap-2 font-size: 0.9375rem font-semibold text-[#475569]">
                <i className="fa fa-check" aria-hidden="true"></i>
                {amenity.replaceAll("_", " ")}
              </span>
            ))}
            {hotel.amenities.length > 6 && (
              <button
                type="button"
                className="amenities-strip__toggle px-0 py-0 border-none bg-none text-[12px] font-bold text-[#EA0C6A] cursor-pointer hover:text-[#a81950]"
              >
                View All
              </button>
            )}
          </div>
        </section>

        {/* Rooms Section */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[18px] font-extrabold text-ink-strong">Rooms</h2>
              <p className="text-[12px] font-semibold text-muted-txt">
                {hotel.stay
                  ? `${formatDate(hotel.stay.checkIn)} – ${formatDate(hotel.stay.checkOut)} · ${plural(
                      hotel.stay.nights,
                      "night"
                    )} · ${plural(rooms, "room")}`
                  : "Add dates to see live availability"}
              </p>
            </div>

            {hotel.rooms.map((room) => (
              <article
                key={room.id}
                className={`relative rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden cursor-pointer transition hover:shadow-md cursor-pointer`}
              >
                {/* Photo */}
                <div className="relative h-56 bg-gray-100 overflow-hidden">
                  <img
                    src={hotel.image}
                    alt={room.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute top-3 left-3 bg-[#EA0C6A] text-white text-xs font-bold px-2 py-1 rounded-full">
                    {hotel.starRating}★
                  </span>
                </div>

                <div className="p-4 flex flex-col justify-between h-full">
                  <div>
                    <h3 className="mt-1 text-xl font-bold text-gray-900 line-clamp-2">{room.name}</h3>
                    <p className="mt-1 text-sm text-gray-500 line-clamp-2">{room.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <span className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-700">
                        ★ {hotel.starRating}-star
                      </span>
                      <span className="text-gray-500">
                        Sleeps {room.maxAdults} adult{room.maxAdults === 1 ? "" : "s"}
                        {room.maxChildren > 0 ? ` + ${room.maxChildren} child${room.maxChildren === 1 ? "" : "ren"}` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                      <p className="text-xs text-gray-500">Price per night</p>
                      <p className="text-2xl font-bold text-[#EA0C6A]">
                        {formatMoney(room.pricePerNightCents, room.currency)}
                      </p>
                      {room.stayTotalCents !== null && (
                        <p className="mt-1 text-sm text-gray-500">
                          Total stay:{" "}
                          <span className="font-semibold text-gray-700">
                            {formatMoney(room.stayTotalCents, room.currency)}
                          </span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!hotel.stay || !room.bookable}
                      onClick={() => {
                        setSelectedRoomId(room.id);
                      }}
                      className="mt-2 h-10 rounded-xl bg-brand px-4 text-[12.5px] font-extrabold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#e2e8f0] disabled:text-[#94a3b8]"
                    >
                      {selectedRoomId === room.id ? "Selected" : "Reserve"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <aside className="space-y-4">
            {selectedRoom ? (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="text-[15px] font-extrabold text-ink-strong">Book via WhatsApp</h2>
                <p className="mt-1 text-[12.5px] text-muted-txt">
                  Send a WhatsApp message to book this room. Your booking details are pre-filled.
                </p>
                <div className="mt-3 space-y-2">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 text-[11px] font-bold text-[#94a3b8]">Room</span>
                    <span className="text-[12px] text-gray-900">{selectedRoom.name}</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 text-[11px] font-bold text-[#94a3b8]">Check-in</span>
                    <span className="text-[12px] text-gray-900">
                      {formatDate(hotel.stay?.checkIn ?? "")}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 text-[11px] font-bold text-[#94a3b8]">Check-out</span>
                    <span className="text-[12px] text-gray-900">
                      {formatDate(hotel.stay?.checkOut ?? "")}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 text-[11px] font-bold text-[#94a3b8]">Guests</span>
                    <span className="text-[12px] text-gray-900">
                      {adults} adult{adults !== 1 ? "s" : ""}{childGuests > 0 ? ` · ${childGuests} child${childGuests !== 1 ? "s" : ""}` : ""}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 text-[11px] font-bold text-[#94a3b8]">Total</span>
                    <span className="text-[16px] font-extrabold text-[#EA0C6A]">
                      {formatMoney(stayTotal, currency)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleWhatsAppBooking}
                  className="mt-4 h-12 w-full rounded-xl bg-brand text-[13.5px] font-extrabold text-white transition hover:bg-[#cf2264] disabled:cursor-not-allowed disabled:bg-[#f4b89a]"
                >
                  Send WhatsApp Message
                </button>
                <p className="mt-2 text-[10.5px] font-medium text-[#94a3b8] text-center">
                  Opens WhatsApp with your booking details pre-filled.
                </p>
              </section>
            ) : (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="text-[15px] font-extrabold text-ink-strong">Select a room</h2>
                <p className="mt-1 text-[12.5px] text-muted-txt">
                  Choose a room type above to book via WhatsApp.
                </p>
              </section>
            )}
          </aside>
        </div>
      </div>

      {/* Sticky Cheapest Room Bar (mobile only) */}
      <section className="md:hidden fixed bottom-0 left-0 right-0 z-[60]">
        <div className="cheapest-room-bar">
          <div className="cheapest-room-bar__content">
            <div className="cheapest-room-bar__details">
              <p className="cheapest-room-bar__label">Cheapest room</p>
              <p className="cheapest-room-bar__title">{selectedRoom?.name ?? hotel.rooms[0]?.name ?? "Basic Room"}</p>
              <p className="cheapest-room-bar__meta">
                <span className="cheapest-room-bar__price">
                  Ksh {Math.round(stayTotal / 100).toLocaleString("en-KE")}
                </span>
                <span className="cheapest-room-bar__divider">•</span>
                <span className="cheapest-room-bar__board">Room Only</span>
              </p>
            </div>
            <button type="button" className="cheapest-room-bar__cta" onClick={handleWhatsAppBooking}>
              Select room
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}