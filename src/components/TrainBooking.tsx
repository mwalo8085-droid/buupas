"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { ApiError, bookingApi, errorMessage, trainTripApi } from "@/lib/api";
import { bookingHref, saveBookingToken } from "@/lib/bookingAccess";
import { formatDate, formatDuration, formatMoney, formatTime } from "@/lib/format";
import type { TrainTripDetail } from "@/types/api";

const MAX_SEATS = 6;

export default function TrainBooking({ scheduleId, travelDate }: { scheduleId: string; travelDate: string }) {
  const { openAuth } = useAuth();
  const router = useRouter();
  const [trip, setTrip] = useState<TrainTripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [passengerNames, setPassengerNames] = useState<Record<number, string>>({});
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    trainTripApi
      .getTrip(scheduleId, travelDate, controller.signal)
      .then((result) => setTrip(result))
      .catch((cause) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(cause, "That train trip could not be loaded."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [scheduleId, travelDate]);

  const contactName = contact.name;
  const contactPhone = contact.phone;
  const contactEmail = contact.email;

  const toggleSeat = (seatNumber: number) => {
    if (!trip || trip.bookedSeats.includes(seatNumber)) return;
    setError("");

    setSelected((current) => {
      if (current.includes(seatNumber)) return current.filter((seat) => seat !== seatNumber);
      if (current.length >= MAX_SEATS) {
        setError(`You can book up to ${MAX_SEATS} seats at a time.`);
        return current;
      }
      return [...current, seatNumber].sort((a, b) => a - b);
    });
  };

  const totalCents = (trip?.priceCents ?? 0) * selected.length;

  const renderSeat = (seatNumber: number) => {
    if (!trip || seatNumber > trip.totalSeats) {
      return <span key={`empty-${seatNumber}`} />;
    }
    const taken = trip.bookedSeats.includes(seatNumber);
    return (
      <button
        key={seatNumber}
        type="button"
        aria-pressed={selected.includes(seatNumber)}
        aria-label={`Seat ${seatNumber}${taken ? " (taken)" : ""}`}
        disabled={taken}
        onClick={() => toggleSeat(seatNumber)}
        className={`grid h-10 place-items-center rounded-[7px_7px_5px_5px] border text-[12px] font-bold transition shadow-[inset_0_-4px_0_rgba(15,23,42,0.06)] ${
          taken
            ? "cursor-not-allowed border-[#e2e8f0] bg-[#e2e8f0] text-[#94a3b8] line-through"
            : selected.includes(seatNumber)
              ? "border-brand bg-brand text-white shadow-[0_6px_14px_-8px_rgba(207,34,100,0.7)]"
              : "border-line bg-white text-[#334155] hover:border-brand hover:text-brand"
        }`}
      >
        {seatNumber}
      </button>
    );
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trip || selected.length === 0 || submitting) return;

    if (!contactName.trim() || !contactPhone.trim()) {
      setError("Enter the lead passenger's full name and mobile number.");
      return;
    }

    const missing = selected.find((seat) => (passengerNames[seat] ?? "").trim().length < 2);
    if (missing !== undefined) {
      setError(`Enter the passenger name for seat ${missing}.`);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const booking = await bookingApi.createTrain({
        scheduleId,
        travelDate,
        seats: selected.map((seatNumber) => ({
          seatNumber,
          passengerName: (passengerNames[seatNumber] ?? contactName).trim(),
          passengerPhone: contactPhone.trim() || undefined,
        })),
        contact: {
          name: contactName.trim(),
          phone: contactPhone.trim(),
          email: contactEmail.trim() || undefined,
        },
        notes: notes.trim() || undefined,
      });
      // Guests are not signed in, so the server hands back a one-time access token.
      // Keep it and carry it in the link, otherwise the booking page cannot be opened.
      if (booking.accessToken) saveBookingToken(booking.reference, booking.accessToken);
      router.push(bookingHref(booking.reference, booking.accessToken));
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "seat_unavailable") {
        const taken = (cause.details as { seats?: number[] } | undefined)?.seats ?? [];
        setSelected((current) => current.filter((seat) => !taken.includes(seat)));
        setError(
          taken.length > 0
            ? `Seat${taken.length === 1 ? "" : "s"} ${taken.join(", ")} just got booked. Pick another seat.`
            : cause.message,
        );
        try {
          setTrip(await trainTripApi.getTrip(scheduleId, travelDate));
        } catch {
          // The next availability refresh will retry.
        }
      } else if (cause instanceof ApiError && cause.status === 401) {
        setError("Your session expired. Sign in again to continue.");
        openAuth();
      } else {
        setError(errorMessage(cause, "We could not create your booking."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
      <div className="bp-container">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/trains" className="text-[12px] font-bold text-brand hover:underline">
              ← Back to train search
            </Link>
            <h1 className="mt-2 text-[24px] font-extrabold tracking-[-0.03em] text-ink-strong">Choose your train seats</h1>
            <p className="mt-1 text-[13px] font-semibold text-muted-txt">
              {trip ? `${trip.route.from.name} → ${trip.route.to.name} · ${formatDate(trip.travelDate)}` : "Loading trip…"}
            </p>
          </div>
          <span className="rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-bold text-[#475569]">
            {selected.length} of {MAX_SEATS} seats selected
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-line bg-white px-6 py-16 text-center text-[14px] text-muted-txt">
            Loading seats…
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-line bg-white px-6 py-16 text-center text-[14px] text-muted-txt">
            {loadError}
          </div>
        ) : trip ? (
          <>
            <section className="rounded-2xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-[72px] place-items-center overflow-hidden rounded-xl border border-line bg-white">
                    {trip.operator.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trip.operator.logoUrl}
                        alt={trip.operator.name}
                        className="h-auto w-[72px] object-contain"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="text-center text-[11px] font-extrabold text-brand">
                        {trip.operator.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <div>
                    <p className="text-[15px] font-extrabold text-ink-strong">{trip.operator.name}</p>
                    <p className="mt-0.5 text-[12px] font-semibold text-muted-txt">
                      {trip.train?.number ? `${trip.train.number} · ` : ""}{trip.trainClass} · {formatDuration(trip.durationMin)} · {trip.seatsAvailable} seats available
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[20px] font-extrabold text-ink-strong">
                    {formatTime(trip.departureAt)} – {formatTime(trip.arrivalAt)}
                  </p>
                  <p className="text-[12px] font-semibold text-muted-txt">{formatMoney(trip.priceCents, trip.currency)} per seat</p>
                </div>
              </div>
            </section>

            <form onSubmit={submit} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-5">
                <section className="overflow-x-auto rounded-2xl border border-line bg-white p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-[15px] font-extrabold text-ink-strong">Seat map</h2>
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-muted-txt">
                      <span className="flex items-center gap-1"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] border border-line bg-white shadow-[inset_0_-3px_0_#f1f5f9]" /> Available</span>
                      <span className="flex items-center gap-1"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] bg-brand shadow-[inset_0_-3px_0_rgba(15,23,42,0.14)]" /> Selected</span>
                      <span className="flex items-center gap-1"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] bg-[#e2e8f0] shadow-[inset_0_-3px_0_rgba(15,23,42,0.05)]" /> Taken</span>
                    </div>
                  </div>

                  <div className="mx-auto max-w-[320px] space-y-2">
                    <div className="mb-3 flex justify-center" aria-hidden="true">
                      <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#94a3b8] text-[18px] leading-none text-[#64748b]">
                        ◉
                      </span>
                    </div>
                    {Array.from({ length: Math.ceil(trip.totalSeats / 4) }, (_, row) => (
                      <div
                        key={row}
                        className="grid grid-cols-[repeat(2,minmax(0,1fr))_18px_repeat(2,minmax(0,1fr))] gap-2"
                      >
                        {renderSeat(row * 4 + 1)}
                        {renderSeat(row * 4 + 2)}
                        <span aria-hidden="true" />
                        {renderSeat(row * 4 + 3)}
                        {renderSeat(row * 4 + 4)}
                      </div>
                    ))}
                  </div>
                </section>

                {selected.length > 0 && (
                  <section className="rounded-2xl border border-line bg-white p-5">
                    <h2 className="mb-3 text-[15px] font-extrabold text-ink-strong">Passenger details</h2>
                    <div className="space-y-3">
                      {selected.map((seatNumber) => (
                        <div key={seatNumber} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <span className="w-20 shrink-0 text-[12px] font-bold text-muted-txt">Seat {seatNumber}</span>
                          <input
                            value={passengerNames[seatNumber] ?? ""}
                            onChange={(event) =>
                              setPassengerNames((current) => ({ ...current, [seatNumber]: event.target.value }))
                            }
                            placeholder="Passenger full name"
                            className="h-11 w-full rounded-xl border border-line px-3 text-[13px] font-semibold text-ink-strong outline-none focus:border-brand"
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <aside className="space-y-4">
                <section className="rounded-2xl border border-line bg-white p-5">
                  <h2 className="mb-3 text-[15px] font-extrabold text-ink-strong">Contact details</h2>
                  <div className="space-y-3">
                    <input
                      value={contactName}
                      onChange={(event) => setContact((current) => ({ ...current, name: event.target.value }))}
                      placeholder="Lead passenger name"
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
                      placeholder="Notes for the operator (optional)"
                      rows={2}
                      className="w-full rounded-xl border border-line px-3 py-2 text-[13px] font-semibold outline-none focus:border-brand"
                    />
                  </div>
                </section>

                <section className="rounded-2xl border border-line bg-white p-5">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-muted-txt">
                    <span>Seats</span>
                    <span>{selected.length || "—"}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[13px] font-semibold text-muted-txt">
                    <span>Fare per seat</span>
                    <span>{formatMoney(trip.priceCents, trip.currency)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#f1f5f9] pt-3">
                    <span className="text-[13px] font-bold text-ink-strong">Total</span>
                    <span className="text-[22px] font-extrabold text-ink-strong">
                      {formatMoney(totalCents, trip.currency)}
                    </span>
                  </div>

                  {error && (
                    <p role="alert" className="mt-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={selected.length === 0 || submitting}
                    className="mt-4 h-12 w-full rounded-xl bg-brand text-[14px] font-extrabold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#f4b89a]"
                  >
                    {submitting ? "Holding your seats…" : "Continue to payment"}
                  </button>
                  <p className="mt-3 text-center text-[11px] font-medium text-[#94a3b8]">
                    Seats are held for 15 minutes. You pay and confirm your seats through WhatsApp on the next page.
                  </p>
                </section>
              </aside>
            </form>
          </>
        ) : null}
      </div>
    </main>
  );
}
