"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { bookingApi, errorMessage, isApiError, paymentConfigApi } from "@/lib/api";
import { readBookingToken, saveBookingToken } from "@/lib/bookingAccess";
import { formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/format";
import MpesaPayPanel from "@/components/MpesaPayPanel";
import { buildBusReservationMessage, buildTrainReservationMessage } from "@/lib/whatsapp";
import type { BookingDetail, PublicPaymentConfig } from "@/types/api";

function statusClass(status: BookingDetail["status"]) {
  if (status === "confirmed") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

/** Shown when a guest opens a booking link that has lost its access token. */
const LOST_LINK_MESSAGE =
  "We could not open this booking from this link. Use the link you were given right after booking, or message us on WhatsApp with your booking reference and we will help.";

export default function BookingPayment({
  reference,
  accessToken: tokenFromLink,
}: {
  reference: string;
  /** The `?t=` value from the booking link, if the visitor came through one. */
  accessToken?: string;
}) {
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState(
    () => process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER ?? "",
  );
  // How customers pay is chosen by the admin: WhatsApp, or an M-Pesa prompt. Null until loaded.
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig | null>(null);
  // Guests have no account, so the booking is opened with a secret token that comes either
  // from the link (?t=...) or from this browser's storage (saved when the booking was made).
  const tokenRef = useRef<string | undefined>(tokenFromLink);

  const loadError = (cause: unknown) =>
    isApiError(cause) && cause.status === 401
      ? LOST_LINK_MESSAGE
      : errorMessage(cause, "We could not load this booking.");

  useEffect(() => {
    const controller = new AbortController();

    const token = tokenFromLink || readBookingToken(reference);
    tokenRef.current = token;
    if (tokenFromLink) saveBookingToken(reference, tokenFromLink);

    bookingApi
      .get(reference, controller.signal, token)
      .then((result) => {
        setBooking(result);
        setError("");
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setError(loadError(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reference, tokenFromLink]);

  useEffect(() => {
    const controller = new AbortController();
    paymentConfigApi
      .get(controller.signal)
      .then((config) => {
        if (controller.signal.aborted) return;
        setPaymentConfig(config);
        if (config.whatsappNumber) setWhatsappNumber(config.whatsappNumber);
      })
      .catch(() => {
        // If the setting cannot be loaded, behave as before: WhatsApp with the built-in number.
        if (!controller.signal.aborted) setPaymentConfig({ method: "whatsapp", whatsappNumber: "" });
      });
    return () => controller.abort();
  }, []);

  const refreshBooking = useCallback(async () => {
    try {
      setBooking(await bookingApi.get(reference, undefined, tokenRef.current));
    } catch {
      // The next visit to the page will show the latest state.
    }
  }, [reference]);

  const cancelBooking = async () => {
    if (!booking || busy) return;
    if (!window.confirm("Cancel this booking? Held seats will be released.")) return;

    setBusy(true);
    setActionError("");
    try {
      setBooking(await bookingApi.cancel(booking.reference, tokenRef.current));
    } catch (cause) {
      setActionError(errorMessage(cause, "The booking could not be cancelled."));
    } finally {
      setBusy(false);
    }
  };

  const mpesaPayment = booking?.status === "pending" && paymentConfig?.method === "finoq";
  const showWhatsappPayment =
    booking?.status === "pending" && paymentConfig !== null && paymentConfig.method === "whatsapp" && whatsappNumber;
  const loadingPaymentOptions = booking?.status === "pending" && paymentConfig === null;

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container rounded-2xl border border-line bg-white px-6 py-16 text-center text-[14px] text-muted-txt">
          Loading booking…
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
                ? mpesaPayment
                  ? `Pay with M-Pesa before ${booking.expiresAt ? formatDateTime(booking.expiresAt) : "the hold expires"}.`
                  : showWhatsappPayment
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
              ) : booking.train ? (
                <div className="mt-4 space-y-3 text-[13px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-ink-strong">
                      {booking.train.trainName ?? booking.train.operatorName}
                      {booking.train.trainNumber ? ` · ${booking.train.trainNumber}` : ""}
                    </span>
                    <span className="font-semibold capitalize text-muted-txt">{booking.train.trainClass}</span>
                  </div>
                  <p className="text-[18px] font-extrabold text-ink-strong">
                    {booking.train.route.from} → {booking.train.route.to}
                  </p>
                  <p className="font-semibold text-muted-txt">
                    {formatDate(booking.train.travelDate)} · {formatTime(booking.train.departureAt)} – {formatTime(booking.train.arrivalAt)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {booking.train.seats.map((seat) => (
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
                    {booking.hotel.nights} night{booking.hotel.nights === 1 ? "" : "s"} · {booking.hotel.rooms} room{booking.hotel.rooms === 1 ? "" : "s"}
                  </p>
                  <p className="font-semibold text-muted-txt">
                    {booking.hotel.adults} adult{booking.hotel.adults === 1 ? "" : "s"}
                    {booking.hotel.children > 0 ? ` · ${booking.hotel.children} child{booking.hotel.children === 1 ? "" : "ren"}` : ""}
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

              {loadingPaymentOptions ? (
                <p className="mt-4 rounded-xl bg-[#f1f5f9] px-3 py-3 text-[12px] font-semibold text-[#64748b]">
                  Loading payment options…
                </p>
              ) : mpesaPayment ? (
                <MpesaPayPanel
                  reference={booking.reference}
                  accessToken={tokenFromLink || readBookingToken(reference)}
                  defaultPhone={booking.contact.phone}
                  amountLabel={formatMoney(booking.totalCents, booking.currency)}
                  onPaid={refreshBooking}
                />
              ) : showWhatsappPayment ? (
                <div className="mt-4 space-y-3 rounded-xl border border-[#2dd4bf] bg-[#ecfdf5] p-3">
                  <p className="text-[12px] font-semibold text-[#065f46]">
                    Pay via WhatsApp. Message <b className="font-mono">{whatsappNumber}</b> with your booking reference:{" "}
                    <b className="font-mono capitalize">{booking.reference}</b>
                  </p>
                  <p className="text-[12px] font-semibold text-[#065f46]">
                    Amount: <b className="font-mono">{formatMoney(booking.totalCents, booking.currency)}</b>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const phone = whatsappNumber.replace(/\D/g, "");
                      if (!phone) return;

                      const message =
                        booking.productType === "bus" && booking.bus
                          ? buildBusReservationMessage(booking)
                          : booking.productType === "train" && booking.train
                            ? buildTrainReservationMessage(booking)
                            : `Hello, I'd like to pay for my booking ${booking.reference}. Amount: ${formatMoney(booking.totalCents, booking.currency)}`;

                      window.location.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
                    }}
                    className="mt-3 w-full h-10 rounded-xl bg-[#2dd4bf] text-[12px] font-extrabold text-[#065f46] hover:bg-[#34d399] transition-colors"
                  >
                    Pay via WhatsApp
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
              {actionError && (
                <p role="alert" className="mt-2 text-[12px] font-semibold text-[#b91c1c]">
                  {actionError}
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
