"use client";

import Link from "next/link";
import { BusIcon, ArrowRightIcon, XIcon } from "@/components/icons";
import { formatDuration, formatMoney, formatTime } from "@/lib/format";
import type { AdminBooking } from "@/types/api";

function statusTone(status: string) {
  if (status === "confirmed") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function paymentTone(status: string | null) {
  if (status === "succeeded") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  if (status === "refunded") return "bg-[#dbeafe] text-[#2563eb]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function dateValue(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type AdminBookingDetailsProps = {
  initialBooking: AdminBooking;
};

export default function AdminBookingDetails({ initialBooking }: AdminBookingDetailsProps) {
  const booking = initialBooking;

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link href="/admin/bookings" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">
              Bookings
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">{booking.reference}</span>
          </div>
          <Link href="/" className="hidden text-[12px] font-bold text-[#cf2264] sm:block">
            Open customer site <ArrowRightIcon className="ml-1 inline h-3 w-3" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">
              Booking details
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              {booking.reference}
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              View complete booking information including passenger, journey, and payment details.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/bookings"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
            >
              <BusIcon className="h-4 w-4 mr-2" /> Back to bookings
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Booking reference</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827] font-mono">
              {booking.reference}
            </p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Status</p>
            <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(booking.status)}`}>
              {booking.status}
            </span>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Payment status</p>
            <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${paymentTone(booking.paymentStatus)}`}>
              {booking.paymentStatus ?? "—"}
            </span>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Amount</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">
              {formatMoney(booking.totalCents, booking.currency)}
            </p>
          </article>
        </div>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Passenger information</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Contact details for the booking.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Name</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.contactName}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Phone</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.contactPhone}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Email</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.contactEmail ?? "Not provided"}</p>
            </article>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Journey information</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Route, operator, and timing details.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2 xl:grid-cols-3">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Route</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.routeName ?? "Hotel booking"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.operatorName ?? "—"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Travel date</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.travelDate ? dateValue(booking.travelDate) : "—"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Departure</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.travelDate ? formatTime(`${booking.travelDate}T00:00:00+03:00`) : "—"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Duration</p>
              <p className="mt-1 font-bold text-[#334155]">{booking.productType === "bus" ? formatDuration(0) : "N/A"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Booking status</p>
              <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(booking.status)}`}>
                {booking.status}
              </span>
            </article>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Payment information</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Payment method and transaction details.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amount</p>
              <p className="mt-1 font-bold text-[#334155]">{formatMoney(booking.totalCents, booking.currency)}</p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">{booking.currency}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
              <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${paymentTone(booking.paymentStatus)}`}>
                {booking.paymentStatus ?? "—"}
              </span>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Created</p>
              <p className="mt-1 font-bold text-[#334155]">{dateValue(booking.createdAt)}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Last updated</p>
              <p className="mt-1 font-bold text-[#334155]">{dateValue(booking.updatedAt)}</p>
            </article>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Booking timeline</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Key dates for this booking.</p>
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-extrabold text-[#111827]">Created</p>
                  <p className="mt-0.5 text-[10px] text-[#94a3b8]">{dateValue(booking.createdAt)}</p>
                </div>
                <span className="text-[11px] text-[#64748b]">{booking.status}</span>
              </div>
              {booking.confirmedAt && (
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-extrabold text-[#111827]">Confirmed</p>
                    <p className="mt-0.5 text-[10px] text-[#94a3b8]">{dateValue(booking.confirmedAt)}</p>
                  </div>
                  <span className="text-[11px] text-[#15803d]">confirmed</span>
                </div>
              )}
              {booking.cancelledAt && (
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-extrabold text-[#111827]">Cancelled</p>
                    <p className="mt-0.5 text-[10px] text-[#94a3b8]">{dateValue(booking.cancelledAt)}</p>
                  </div>
                  <span className="text-[11px] text-[#b91c1c]">cancelled</span>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
