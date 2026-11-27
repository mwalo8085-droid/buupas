"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { bookingApi, errorMessage, hotelApi, isApiError } from "@/lib/api";
import { formatDate, formatMoney, plural } from "@/lib/format";
import type { HotelDetail, HotelRoom } from "@/types/api";

interface HotelDetailViewProps {
  slug: string;
  checkIn?: string;
  checkOut?: string;
  rooms: number;
  adults: number;
  childGuests: number;
}

export default function HotelDetailView({ slug, checkIn, checkOut, rooms, adults, childGuests }: HotelDetailViewProps) {
  const router = useRouter();
  const { user, openAuth } = useAuth();
  const [hotel, setHotel] = useState<HotelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    hotelApi
      .get(slug, { checkIn, checkOut, rooms, adults, children: childGuests }, controller.signal)
      .then((result) => {
        setHotel(result);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(cause, "This hotel could not be loaded."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, checkIn, checkOut, rooms, adults, childGuests]);

  const contactName = contact.name || user?.name || "";
  const contactPhone = contact.phone || user?.phone || "";
  const contactEmail = contact.email || user?.email || "";

  const selectedRoom: HotelRoom | null = hotel?.rooms.find((room) => room.id === selectedRoomId) ?? null;
  const canBook = Boolean(hotel?.stay && selectedRoom?.bookable);

  const reserve = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hotel?.stay || !selectedRoom || busy) return;

    if (!user) {
      setError("Sign in to confirm this reservation.");
      openAuth();
      return;
    }
    if (contactName.trim().length < 2 || contactPhone.trim().length < 7) {
      setError("Enter the guest's full name and mobile number.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const booking = await bookingApi.createHotel({
        roomTypeId: selectedRoom.id,
        checkIn: hotel.stay.checkIn,
        checkOut: hotel.stay.checkOut,
        rooms,
        adults,
        children: childGuests,
        contact: {
          name: contactName.trim(),
          phone: contactPhone.trim(),
          email: contactEmail.trim() || undefined,
        },
        notes: notes.trim() || undefined,
      });
      router.push(`/bookings/${booking.reference}`);
    } catch (cause) {
      if (isApiError(cause) && cause.code === "room_unavailable") {
        setError("Those rooms were just taken. Pick another room type or different dates.");
        try {
          setHotel(await hotelApi.get(slug, { checkIn, checkOut, rooms, adults, children: childGuests }));
        } catch {
          // The next availability refresh will retry.
        }
      } else if (isApiError(cause) && cause.status === 401) {
        setError("Your session expired. Sign in again to continue.");
        openAuth();
      } else {
        setError(errorMessage(cause, "We could not create your reservation."));
      }
    } finally {
      setBusy(false);
    }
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

  return (
    <main className="min-h-screen bg-[#f8fafc] pb-16 pt-20">
      <section className="relative h-[240px] overflow-hidden bg-[#17172f] lg:h-[320px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hotel.image} alt={hotel.name} className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="bp-container relative flex h-full flex-col justify-end pb-6 text-white">
          <Link href="/hotels/home" className="mb-auto mt-4 w-fit text-[12px] font-bold text-white/80 hover:text-white">
            ← Back to hotel search
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/70">{hotel.city.name}</p>
              <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.04em] lg:text-[36px]">{hotel.name}</h1>
              <p className="mt-1 text-[12.5px] font-semibold text-white/80">{hotel.address}</p>
            </div>
            <div className="rounded-xl bg-white/95 px-3 py-2 text-[#0f172a]">
              <p className="text-[16px] font-extrabold">{hotel.guestRating.toFixed(1)} / 5</p>
              <p className="text-[10.5px] font-semibold text-[#64748b]">{hotel.reviewCount.toLocaleString("en-KE")} reviews</p>
            </div>
          </div>
        </div>
      </section>

      <div className="bp-container pt-6">
        <p className="max-w-[820px] text-[13.5px] leading-6 text-muted-txt">{hotel.description}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {hotel.amenities.map((amenity) => (
            <span key={amenity} className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
              {amenity.replaceAll("_", " ")}
            </span>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[18px] font-extrabold text-ink-strong">Rooms</h2>
              <p className="text-[12px] font-semibold text-muted-txt">
                {hotel.stay
                  ? `${formatDate(hotel.stay.checkIn)} – ${formatDate(hotel.stay.checkOut)} · ${plural(hotel.stay.nights, "night")} · ${plural(rooms, "room")}`
                  : "Add dates to see live availability"}
              </p>
            </div>

            {hotel.rooms.map((room) => (
              <article
                key={room.id}
                className={`rounded-2xl border bg-white p-5 transition ${
                  selectedRoomId === room.id ? "border-brand shadow-[0_12px_28px_-20px_rgba(207,34,100,0.5)]" : "border-line"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-extrabold text-ink-strong">{room.name}</h3>
                    <p className="mt-1 text-[12.5px] leading-5 text-muted-txt">{room.description}</p>
                    <p className="mt-2 text-[11.5px] font-semibold text-[#475569]">
                      Sleeps {room.maxAdults} adult{room.maxAdults === 1 ? "" : "s"}
                      {room.maxChildren > 0 ? ` + ${room.maxChildren} child${room.maxChildren === 1 ? "" : "ren"}` : ""} per room
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                      {hotel.stay ? (
                        <span className={`rounded-full px-2 py-0.5 ${room.bookable ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#fef2f2] text-[#b91c1c]"}`}>
                          {room.bookable ? `${room.availableRooms} room${room.availableRooms === 1 ? "" : "s"} left` : "Not available for these dates"}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[#475569]">
                          {room.totalRooms} room{room.totalRooms === 1 ? "" : "s"} in total
                        </span>
                      )}
                      {!room.fitsGuests && (
                        <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[#b45309]">Too small for your party</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">Per night</p>
                    <p className="text-[20px] font-extrabold text-ink-strong">{formatMoney(room.pricePerNightCents, room.currency)}</p>
                    {room.stayTotalCents !== null && (
                      <p className="text-[11.5px] font-semibold text-muted-txt">
                        {formatMoney(room.stayTotalCents, room.currency)} total
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={!hotel.stay || !room.bookable}
                      onClick={() => {
                        setSelectedRoomId(room.id);
                        setError("");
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

          <aside>
            <form onSubmit={reserve} className="space-y-4">
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="text-[15px] font-extrabold text-ink-strong">Your reservation</h2>

                {hotel.stay ? (
                  <div className="mt-3 space-y-1.5 text-[12.5px] font-semibold text-muted-txt">
                    <p>{formatDate(hotel.stay.checkIn)} → {formatDate(hotel.stay.checkOut)}</p>
                    <p>
                      {plural(hotel.stay.nights, "night")} ·                      {plural(rooms, "room")} · {plural(adults, "adult")}
                      {childGuests > 0 ? ` · ${plural(childGuests, "child", "children")}` : ""}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl bg-[#fffbeb] px-3 py-3 text-[12px] font-semibold text-[#92400e]">
                    Choose check-in and check-out dates to reserve a room.
                    <Link href="/hotels/home" className="ml-1 underline">Search with dates</Link>
                  </div>
                )}

                <div className="mt-3 rounded-xl bg-[#f8fafc] px-3 py-3">
                  {selectedRoom ? (
                    <>
                      <p className="text-[12px] font-extrabold text-[#334155]">{selectedRoom.name}</p>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-[11.5px] font-semibold text-muted-txt">
                          {selectedRoom.stayTotalCents !== null ? "Stay total" : "Per night"}
                        </span>
                        <span className="text-[18px] font-extrabold text-ink-strong">
                          {formatMoney(selectedRoom.stayTotalCents ?? selectedRoom.pricePerNightCents, selectedRoom.currency)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-[12px] font-semibold text-[#64748b]">Select a room to continue.</p>
                  )}
                </div>

                <div className="mt-3 space-y-2.5">
                  <input
                    value={contactName}
                    onChange={(event) => setContact((current) => ({ ...current, name: event.target.value }))}
                    placeholder="Guest full name"
                    className="h-11 w-full rounded-xl border border-line px-3 text-[13px] font-semibold outline-none focus:border-brand"
                  />
                  <input
                    value={contactPhone}
                    onChange={(event) => setContact((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="Mobile number, e.g. 0712345678"
                    inputMode="tel"
                    className="h-11 w-full rounded-xl border border-line px-3 text-[13px] font-semibold outline-none focus:border-brand"
                  />
                  <input
                    value={contactEmail}
                    onChange={(event) => setContact((current) => ({ ...current, email: event.target.value }))}
                    placeholder="Email (optional)"
                    type="email"
                    className="h-11 w-full rounded-xl border border-line px-3 text-[13px] font-semibold outline-none focus:border-brand"
                  />
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Special requests (optional)"
                    rows={2}
                    className="w-full rounded-xl border border-line px-3 py-2 text-[13px] font-semibold outline-none focus:border-brand"
                  />
                </div>

                {!user && (
                  <button
                    type="button"
                    onClick={openAuth}
                    className="mt-3 h-10 w-full rounded-xl border border-[#f2c7d8] bg-[#fff7fa] text-[12px] font-extrabold text-[#9d174d]"
                  >
                    Sign in to reserve
                  </button>
                )}

                {error && (
                  <p role="alert" className="mt-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canBook || busy}
                  className="mt-3 h-12 w-full rounded-xl bg-brand text-[13.5px] font-extrabold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#f4b89a]"
                >
                  {busy ? "Holding your room…" : "Continue to payment"}
                </button>
                <p className="mt-2 text-center text-[10.5px] font-medium text-[#94a3b8]">
                  Rooms are held for 20 minutes. Payment is simulated in this environment.
                </p>
              </section>
            </form>
          </aside>
        </div>
      </div>
    </main>
  );
}
