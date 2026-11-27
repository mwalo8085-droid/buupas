"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-context";
import { bookingApi, errorMessage, isApiError, paymentApi } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/format";
import type { BookingDetail, Payment, PaymentProvider } from "@/types/api";

const PROVIDERS: { id: PaymentProvider; label: string; hint: string }[] = [
  { id: "mpesa", label: "M-Pesa", hint: "Pay with your M-Pesa wallet" },
  { id: "airtel", label: "Airtel Money", hint: "Pay with Airtel Money" },
  { id: "card", label: "Card", hint: "Visa or Mastercard" },
];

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
  const [provider, setProvider] = useState<PaymentProvider>("mpesa");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [instructions, setInstructions] = useState("");
  const [payment, setPayment] = useState<Payment | null>(null);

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

  const mobilePhone = phone || booking?.contact.phone || "";

  const startPayment = async () => {
    if (!booking || busy) return;
    if (provider !== "card" && mobilePhone.trim().length < 7) {
      setActionError("Enter the mobile number that will pay for this booking.");
      return;
    }

    setBusy(true);
    setActionError("");
    try {
      const result = await paymentApi.create({
        bookingReference: booking.reference,
        provider,
        phone: provider === "card" ? undefined : mobilePhone.trim(),
      });
      setPayment(result.payment);
      setInstructions(result.instructions);
    } catch (cause) {
      setActionError(errorMessage(cause, "We could not start the payment."));
    } finally {
      setBusy(false);
    }
  };

  const simulatePayment = async () => {
    if (!payment || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const updated = await paymentApi.simulate(payment.id, "succeeded");
      setPayment(updated);
      await load();
    } catch (cause) {
      setActionError(errorMessage(cause, "The sandbox payment could not be completed."));
    } finally {
      setBusy(false);
    }
  };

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
                ? `Complete payment before ${booking.expiresAt ? formatDateTime(booking.expiresAt) : "the hold expires"}.`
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

              {booking.status === "pending" ? (
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {PROVIDERS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setProvider(option.id);
                          setPayment(null);
                          setInstructions("");
                          setActionError("");
                        }}
                        className={`rounded-xl border px-2 py-3 text-[11px] font-extrabold transition ${
                          provider === option.id
                            ? "border-brand bg-[#fdf2f6] text-brand"
                            : "border-line text-[#475569] hover:border-brand"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>

                  {provider !== "card" && (
                    <input
                      value={mobilePhone}
                      onChange={(event) => setPhone(event.target.value)}
                      inputMode="tel"
                      placeholder="Mobile number, e.g. 0712345678"
                      className="h-11 w-full rounded-xl border border-line px-3 text-[13px] font-semibold outline-none focus:border-brand"
                    />
                  )}

                  {actionError && (
                    <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
                      {actionError}
                    </p>
                  )}

                  {payment?.status === "pending" ? (
                    <div className="space-y-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3">
                      <p className="text-[12px] font-semibold text-[#92400e]">{instructions}</p>
                      <p className="font-mono text-[11px] text-[#92400e]">Ref: {payment.providerRef}</p>
                      <button
                        type="button"
                        onClick={simulatePayment}
                        disabled={busy}
                        className="h-10 w-full rounded-lg bg-[#b45309] text-[12px] font-extrabold text-white disabled:opacity-60"
                      >
                        {busy ? "Completing…" : "Simulate successful payment"}
                      </button>
                      <p className="text-[10px] font-medium text-[#92400e]">
                        Sandbox only. Real provider callbacks replace this in production.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={startPayment}
                      disabled={busy}
                      className="h-11 w-full rounded-xl bg-brand text-[13px] font-extrabold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#f4b89a]"
                    >
                      {busy ? "Starting payment…" : `Pay with ${PROVIDERS.find((item) => item.id === provider)?.label}`}
                    </button>
                  )}
                </div>
              ) : booking.status === "confirmed" ? (
                <p className="mt-4 rounded-xl bg-[#f0fdf4] px-3 py-3 text-[12px] font-semibold text-[#15803d]">
                  Payment received. Your seats are confirmed.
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
