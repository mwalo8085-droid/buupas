"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-context";
import { bookingApi, errorMessage, isApiError } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/format";
import type { BookingDetail } from "@/types/api";

function statusClass(status: BookingDetail["status"]) {
  if (status === "confirmed") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

export default function BookingPayment({ reference }: { reference: string }) {
  const { user, loading: authLoading, openAuth } = useAuth();
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappLoading, setWhatsappLoading] = useState(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await bookingApi.get(reference, signal);
      setBooking(result);
      setError("");
      setUnauthorized(false);
      return result;
    } catch (cause) {
      if (signal?.aborted) return null;
      if (isApiError(cause) && cause.status === 401) {
        setUnauthorized(true);
      } else {
        setError(errorMessage(cause, "We could not load this booking."));
      }
      return null;
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();

    bookingApi
      .get(reference, controller.signal)
      .then((result) => {
        setBooking(result);
        setError("");
        setUnauthorized(false);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        if (isApiError(cause) && cause.status === 401) {
          setUnauthorized(true);
        } else {
          setError(errorMessage(cause, "We could not load this booking."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [authLoading, user, reference]);

  useEffect(() => {
    const number = process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER ?? "";
    setWhatsappNumber(number);
    setWhatsappLoading(false);
  }, []);

  const cancelBooking = async () => {
    if (!booking || busy) return;
    if (!window.confirm("Cancel this booking? Held seats will be released.")) return;

    setBusy(true);
    setActionError("");
    try {
      setBooking(await bookingApi.cancel(booking.reference));
    } catch (cause) {
      setActionError(errorMessage(cause, "The booking could not be cancelled."));
    } finally {
      setBusy(false);
    }
  };

  const showWhatsappPayment = booking?.status === "pending" && whatsappNumber;

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container rounded-2xl border border-line bg-white px-6 py-16 text-center text-[14px] text-muted-txt">
          Loading booking…
        </div>
      </main>
    );
  }

  if (unauthorized || !user) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container max-w-[520px]">
          <div className="rounded-2xl border border-line bg-white p-8 text-center">
            <h1 className="text-[22px] font-extrabold text-ink-strong">Sign in to view this booking</h1>
            <p className="mt-2 text-[13px] font-semibold text-muted-txt">
              Booking {reference} is linked to your BuuPass account.
            </p>
            <button
              type="button"
              onClick={openAuth}
              className="mt-5 h-11 rounded-xl bg-brand px-5 text-[13px] font-extrabold text-white hover:bg-brand-dark"
            >
              Sign in
            </button>
            <Link href="/" className="mt-3 block text-[12px] font-bold text-muted-txt hover:text-brand">
              Back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (error || !booking) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container max-w-[520px] rounded-2xl border border-line bg-white p-8 text-center text-[14px] text-muted-txt">
          {error || "Booking not found."}
          <Link href="/" className="mt-4 block text-[12px] font-bold text-brand hover:underline">
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
      <div className="bp-container">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/" className="text-[12px] font-bold text-brand hover:underline">
              ← Back to home
            </Link>
            <h1 className="mt-2 flex items-center gap-3 text-[24px] font-extrabold tracking-[-0.03em] text-ink-strong">
              Booking {booking.reference}
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold capitalize ${statusClass(booking.status)}`}>
                {booking.status}
              </span>
            </h1>
            <p className="mt-1 text-[13px] font-semibold text-muted-txt">
              {booking.status === "pending"
                ? showWhatsappPayment
                  ? `Pay via WhatsApp: message ${whatsappNumber} with your booking reference ${booking.reference}.`
                  : `Complete payment before ${booking.expiresAt ? formatDateTime(booking.expiresAt) : "the hold expires"}.`
                : booking.status === "confirmed"
                  ? "Your booking is confirmed. Have a great trip!"
                  : "This booking is no longer active."}
            </p>
          </div>
          <Link href="/hotels/home" className="text-[12px] font-bold text-brand hover:underline">
            Book a hotel
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="text-[15px] font-extrabold text-ink-strong">Trip details</h2>
              {booking.bus ? (
                <div className="mt-4 space-y-3 text-[13px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-ink-strong">{booking.bus.operatorName}</span>
                    <span className="font-semibold text-muted-txt">{booking.bus.busClass}</span>
                  </div>
                  <p className="text-[18px] font-extrabold text-ink-strong">
                    {booking.bus.route.from} → {booking.bus.route.to}
                  </p>
                  <p className="font-semibold text-muted-txt">
                    {formatDate(booking.bus.travelDate)} · {formatTime(booking.bus.departureAt)} – {formatTime(booking.bus.arrivalAt)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {booking.bus.seats.map((seat) => (
                      <span key={seat.seatNumber} className="rounded-full bg-[#f8fafc] px-2.5 py-1 text-[11px] font-bold text-[#475569]">
                        Seat {seat.seatNumber} · {seat.passengerName}
                      </span>
                    ))}
                  </div>
                </div>
              ) : booking.hotel ? (
                <div className="mt-4 space-y-2 text-[13px]">
                  <p className="text-[18px] font-extrabold text-ink-strong">{booking.hotel.hotel.name}</p>
                  <p className="font-semibold text-muted-txt">
                    {booking.hotel.hotel.city} · {booking.hotel.roomType.name}
                  </p>
                  <p className="font-semibold text-muted-txt">
                    {formatDate(booking.hotel.checkIn)} → {formatDate(booking.hotel.checkOut)} ·{" "}
                    {booking.hotel.nights} night{booking.hotel.nights === 1 ? "" : "s"} · {booking.hotel.rooms} room
                    {booking.hotel.rooms === 1 ? "" : "s"}
                  </p>
                  <p className="font-semibold text-muted-txt">
                    {booking.hotel.adults} adult{booking.hotel.adults === 1 ? "" : "s"}
                    {booking.hotel.children > 0 ? ` · ${booking.hotel.children} child${booking.hotel.children === 1 ? "" : "ren"}` : ""}
                  </p>
                </div>
              ) : null}

              <div className="mt-5 grid gap-3 border-t border-[#f1f5f9] pt-4 text-[12.5px] sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">Contact</p>
                  <p className="mt-1 font-bold text-[#334155]">{booking.contact.name}</p>
                  <p className="text-muted-txt">{booking.contact.phone}</p>
                  {booking.contact.email && <p className="text-muted-txt">{booking.contact.email}</p>}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">Booked</p>
                  <p className="mt-1 font-bold text-[#334155]">{formatDateTime(booking.createdAt)}</p>
                  {booking.notes && <p className="mt-1 text-muted-txt">“{booking.notes}”</p>}
                </div>
              </div>
            </section>

            {booking.payments.length > 0 && (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="mb-3 text-[15px] font-extrabold text-ink-strong">Payment history</h2>
                <ul className="divide-y divide-[#f1f5f9]">
                  {booking.payments.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                      <span className="font-bold capitalize text-[#334155]">{item.provider}</span>
                      <span className="font-mono text-[11px] text-[#94a3b8]">{item.providerRef}</span>
                      <span className="font-semibold text-muted-txt">{formatDateTime(item.createdAt)}</span>
                      <span className="flex items-center gap-3">
                        <span className="font-extrabold text-ink-strong">{formatMoney(item.amountCents, item.currency)}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                          item.status === "succeeded"
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : item.status === "pending"
                              ? "bg-[#fef3c7] text-[#b45309]"
                              : "bg-[#f1f5f9] text-[#64748b]"
                        }`}>
                          {item.status}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-line bg-white p-5">
              <div className="flex items-center justify-between text-[13px] font-semibold text-muted-txt">
                <span>Total</span>
                <span className="text-[24px] font-extrabold text-ink-strong">
                  {formatMoney(booking.totalCents, booking.currency)}
                </span>
              </div>

              {showWhatsappPayment ? (
                <div className="mt-4 space-y-3 rounded-xl border border-[#2dd4bf] bg-[#ecfdf5] p-3">
                  <p className="text-[12px] font-semibold text-[#065f46]">
                    Pay via WhatsApp. Message <b className="font-mono">{whatsappNumber}</b> with your booking reference:{" "}
                    <b className="font-mono capitalize">{booking.reference}</b>
                  </p>
                  <p className="text-[12px] font-semibold text-[#065f46]">
                    Amount: <b className="font-mono">{formatMoney(booking.totalCents, booking.currency)}</b>
                  </p>
                  <p className="text-[11px] font-medium text-[#065f46]">
                    Once you&apos;ve paid, we&apos;ll confirm your booking and your seats will be secured.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const phone = String(whatsappNumber).replace(/[^+\d]/g, "");
                      const seats = booking.bus?.seats
                        ? booking.bus.seats.map((s) => s.seatNumber).join(", ")
                        : "";

                      let message = "";
                      if (booking.productType === "bus" && booking.bus) {
                        message =
`*━━━━━━━━━━━━━━━━━━━━━*
   *BUSCAR COACH*
   _Comfort in Motion Across East Africa_
*━━━━━━━━━━━━━━━━━━━━━*

*OFFICIAL BOOKING REQUEST*
---------------------------------------------
*Reference:* _${booking.reference}_
*Route:* _${booking.bus.route.from} to ${booking.bus.route.to}_
*Trip Type:* _One-Way_
*Date of Travel:* _${booking.bus.travelDate}_
*Scheduled Departure:* _${booking.bus.departureAt} – ${booking.bus.arrivalAt}_
*Service Class:* _${booking.bus.busClass} ${booking.bus.operatorName}_

*PASSENGER INFORMATION:*
• *Name:* _${booking.contact.name}_
• *Contact Phone:* _${booking.contact.phone}_

*SEAT RESERVATION:*
• *Selected Seat(s):* *${seats}*
• *Total Payable Fare:* *${formatMoney(booking.totalCents, booking.currency)}_

*ADDITIONAL SPECIFICATIONS:*
• *Notes:* _${booking.notes ?? "None specified"}_

*━━━━━━━━━━━━━━━━━━━━━*
_Thank you for choosing Buscar Coach. This request has been pre-validated and formatted via the official online booking engine._`;
                      } else if (booking.productType === "hotel" && booking.hotel) {
                        message =
`*━━━━━━━━━━━━━━━━━━━━━*
   *BUSCAR COACH*
   _Comfort in Motion Across East Africa_
*━━━━━━━━━━━━━━━━━━━━━*

*OFFICIAL BOOKING REQUEST*
---------------------------------------------
*Reference:* _${booking.reference}_
*Hotel:* _${booking.hotel.hotel.name} (${booking.hotel.hotel.city})_
*Check-in:* _${booking.hotel.checkIn}_
*Check-out:* _${booking.hotel.checkOut}_
*Nights:* _${booking.hotel.nights}_
*Rooms:* _${booking.hotel.rooms}_
*Guests:* _${booking.hotel.adults} adult${booking.hotel.adults === 1 ? "" : "s"}, ${booking.hotel.children} child${booking.hotel.children === 1 ? "" : "ren"}_
*Room Type:* _${booking.hotel.roomType.name}_

*PASSENGER INFORMATION:*
• *Name:* _${booking.contact.name}_
• *Contact Phone:* _${booking.contact.phone}_

*TOTAL PAYABLE FARE:* *${formatMoney(booking.totalCents, booking.currency)}_

*ADDITIONAL SPECIFICATIONS:*
• *Notes:* _${booking.notes ?? "None specified"}_

*━━━━━━━━━━━━━━━━━━━━━*
_Thank you for choosing Buscar Coach. This request has been pre-validated and formatted via the official online booking engine._`;
                      } else {
                        message = `Hello, I'd like to pay for my booking ${booking.reference}. Amount: ${formatMoney(booking.totalCents, booking.currency)}`;
                      }

                      window.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
                    }}
                    className="mt-3 w-full h-10 rounded-xl bg-[#2dd4bf] text-[12px] font-extrabold text-[#065f46] hover:bg-[#34d399] transition-colors"
                  >
                    Open WhatsApp to pay
                  </button>
                </div>
              ) : booking.status === "pending" ? (
                <div className="mt-4 rounded-xl bg-[#fef3c7] p-3 text-[12px] font-semibold text-[#b45309]">
                  Payment instructions will appear here once a WhatsApp contact number is configured.
                </div>
              ) : booking.status === "confirmed" ? (
                <p className="mt-4 rounded-xl bg-[#f0fdf4] px-3 py-3 text-[12px] font-semibold text-[#15803d]">
                  Payment received. Your booking is confirmed.
                </p>
              ) : (
                <p className="mt-4 rounded-xl bg-[#f1f5f9] px-3 py-3 text-[12px] font-semibold text-[#64748b]">
                  This booking cannot be paid.
                </p>
              )}

              {(booking.status === "pending" || booking.status === "confirmed") && (
                <button
                  type="button"
                  onClick={cancelBooking}
                  disabled={busy}
                  className="mt-3 h-10 w-full rounded-xl border border-line text-[12px] font-bold text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-60"
                >
                  Cancel booking
                </button>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
