"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BusIcon, HotelIcon, SearchIcon, XIcon } from "@/components/icons";
import { adminBookingApi } from "@/lib/api";
import { formatMoney, formatTime } from "@/lib/format";
import type { AdminBooking } from "@/types/api";

const BOOKING_STATUSES: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
];

const PAYMENT_STATUSES: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "succeeded", label: "Succeeded" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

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

function money(cents: number, currency: string) {
  return `${currency === "KES" ? "KES" : currency} ${(cents / 100).toLocaleString("en-KE")}`;
}

function dateValue(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type AdminBookingsProps = {
  initialBookings: AdminBooking[];
  total: number;
  page: number;
  pageSize: number;
};

export default function AdminBookings({
  initialBookings,
  total,
  page: initialPage,
  pageSize: initialPageSize,
}: AdminBookingsProps) {
  const [bookings, setBookings] = useState<AdminBooking[]>(initialBookings);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [routeFilter, setRouteFilter] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [travelDateFilter, setTravelDateFilter] = useState("");
  const [sortBy, setSortBy] = useState<"reference" | "contactName" | "status" | "createdAt" | "totalCents">("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(null);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const routes = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bookings) {
      if (b.routeName) map.set(b.routeId ?? "", b.routeName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [bookings]);

  const operators = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bookings) {
      if (b.operatorName) map.set(b.operatorId ?? "", b.operatorName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [bookings]);

  const visible = useMemo(() => {
    let result = bookings.filter((booking) => {
      const text = `${booking.reference} ${booking.contactName} ${booking.contactPhone} ${booking.contactEmail ?? ""}`.toLowerCase();
      const matchesQuery = text.includes(query.toLowerCase());
      const matchesStatus = statusFilter === "all" || booking.status === statusFilter;
      const matchesPayment =
        paymentFilter === "all" || booking.paymentStatus === paymentFilter;
      const matchesRoute = routeFilter ? booking.routeId === routeFilter : true;
      const matchesOperator = operatorFilter ? booking.operatorId === operatorFilter : true;
      const matchesTravelDate = travelDateFilter ? booking.travelDate === travelDateFilter : true;
      return matchesQuery && matchesStatus && matchesPayment && matchesRoute && matchesOperator && matchesTravelDate;
    });

    result = [...result].sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      const comparison = String(aVal ?? "").localeCompare(String(bVal ?? ""));
      return sortDir === "asc" ? comparison : -comparison;
    });
    return result;
  }, [bookings, query, statusFilter, paymentFilter, routeFilter, operatorFilter, travelDateFilter, sortBy, sortDir]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminBookingApi.list({
        query: query || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        paymentStatus: paymentFilter === "all" ? undefined : paymentFilter,
        routeId: routeFilter || undefined,
        operatorId: operatorFilter || undefined,
        travelDate: travelDateFilter || undefined,
        sortBy,
        sortDir,
        page,
        pageSize,
      });
      setBookings(result.bookings);
      setPage(result.page);
      setPageSize(result.pageSize);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, paymentFilter, routeFilter, operatorFilter, travelDateFilter, sortBy, sortDir, page, pageSize]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await adminBookingApi.list({
          query: query || undefined,
          status: statusFilter === "all" ? undefined : statusFilter,
          paymentStatus: paymentFilter === "all" ? undefined : paymentFilter,
          routeId: routeFilter || undefined,
          operatorId: operatorFilter || undefined,
          travelDate: travelDateFilter || undefined,
          sortBy,
          sortDir,
          page,
          pageSize,
        });
        if (!cancelled) {
          setBookings(result.bookings);
          setPage(result.page);
          setPageSize(result.pageSize);
        }
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load bookings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, statusFilter, paymentFilter, routeFilter, operatorFilter, travelDateFilter, sortBy, sortDir, page, pageSize]);

  const handleCancel = async (reference: string) => {
    setCancelling(reference);
    try {
      const updated = await adminBookingApi.cancel(reference);
      setBookings((prev) => prev.map((b) => (b.reference === reference ? updated : b)));
      if (selectedBooking?.reference === reference) setSelectedBooking(updated);
      setCancelBookingId(null);
      setCancelling(null);
    } catch (err: unknown) {
      setCancelling(null);
      setError(err instanceof Error ? err.message : "Failed to cancel booking.");
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">
              Admin overview
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">Bookings</span>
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
              Booking management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Bookings
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Monitor, search, and manage passenger bookings across buses and hotels.
            </p>
          </div>
          <div className="rounded-xl bg-white px-4 py-3 text-right shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">
              Total records
            </p>
            <p className="mt-1 text-[20px] font-extrabold text-[#111827]">{total}</p>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-xl bg-[#fef2f2] border border-[#fee2e2] p-4">
            <p className="text-[12px] font-semibold text-[#b91c1c]">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              className="mt-2 text-[11px] font-extrabold text-[#cf2264] underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">All bookings</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">
                {visible.length} of {total} booking{total === 1 ? "" : "s"}{
                  loading ? " loading…" : ""
                }
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
                <SearchIcon className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search reference, customer name, phone or email"
                  className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]"
                />
              </label>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[160px]"
              >
                {BOOKING_STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={paymentFilter}
                onChange={(event) => setPaymentFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[160px]"
              >
                {PAYMENT_STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={routeFilter}
                onChange={(event) => setRouteFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[180px]"
              >
                <option value="">All routes</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={operatorFilter}
                onChange={(event) => setOperatorFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[160px]"
              >
                <option value="">All operators</option>
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={travelDateFilter}
                onChange={(event) => setTravelDateFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[160px]"
              />
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSortBy(sortBy === "createdAt" ? "createdAt" : sortBy);
                    setSortDir(sortDir === "asc" ? "desc" : "asc");
                  }}
                  className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-[11px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
                >
                  Sort
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left">
              <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Booking</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Travel date</th>
                  <th className="px-5 py-3">Operator</th>
                  <th className="px-5 py-3">Seats</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {visible.map((booking) => (
                  <tr
                    key={booking.id}
                    className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                  >
                    <td className="px-5 py-4 font-mono text-[11px] font-bold text-[#111827]">
                      {booking.reference}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{booking.contactName}</p>
                      <p className="mt-0.5 text-[10px] text-[#94a3b8]">
                        {booking.contactPhone}{booking.contactEmail ? ` · ${booking.contactEmail}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2">
                        <span
                          className={`grid h-7 w-7 place-items-center rounded-lg ${
                            booking.productType === "bus"
                              ? "bg-[#fff1f6] text-[#cf2264]"
                              : "bg-[#fff7ed] text-[#ea580c]"
                          }`}
                        >
                          {booking.productType === "bus" ? (
                            <BusIcon className="h-3.5 w-3.5" />
                          ) : (
                            <HotelIcon className="h-3.5 w-3.5" />
                          )}
                        </span>
                        {booking.productType === "bus" ? (
                          <>
                            {booking.routeName}
                            <p className="mt-0.5 text-[10px] text-[#94a3b8]">{booking.travelDate ? dateValue(booking.travelDate) : "—"}</p>
                          </>
                        ) : (
                          "Hotel stay"
                        )}
                      </span>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">{dateValue(booking.createdAt)}</td>
                    <td className="px-5 py-4">
                      <p className="text-[11px] text-[#111827]">{booking.operatorName ?? "—"}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{booking.travelDate ? dateValue(booking.travelDate) : "—"}</p>
                    </td>
                    <td className="px-5 py-4 font-extrabold text-[#111827]">
                      {money(booking.totalCents, booking.currency)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${paymentTone(booking.paymentStatus)}`}
                      >
                        {booking.paymentStatus ?? "—"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(booking.status)}`}
                      >
                        {booking.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBooking(booking)}
                        className="font-extrabold text-[#cf2264] hover:underline mr-3"
                      >
                        Details
                      </button>
                      {(booking.status === "pending" || booking.status === "confirmed") && (
                        <button
                          type="button"
                          onClick={() => setCancelBookingId(booking.reference)}
                          className="font-extrabold text-[#b91c1c] hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                      No bookings match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > pageSize && (
            <div className="mt-4 flex items-center justify-between px-5 sm:px-6">
              <p className="text-[11px] text-[#64748b]">
                Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, total)} of {total}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1 || loading}
                  className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(Math.ceil(total / pageSize), p + 1))}
                  disabled={page * pageSize >= total || loading}
                  className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] hover:bg-[#f8fafc] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Booking details slide-over */}
        {selectedBooking && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedBooking(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Booking details</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedBooking.reference}</h2>
                </div>
                <button type="button" aria-label="Close details" onClick={() => setSelectedBooking(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold text-[#94a3b8]">Customer</p>
                <p className="mt-1 font-extrabold text-[#111827]">{selectedBooking.contactName}</p>
                <p className="mt-1 text-[12px] text-[#64748b]">
                  {selectedBooking.contactPhone}
                  {selectedBooking.contactEmail ? ` · ${selectedBooking.contactEmail}` : ""}
                </p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Service</p>
                  <p className="mt-1 font-extrabold text-[#111827]">{selectedBooking.operatorName ?? "Hotel booking"}</p>
                  <p className="mt-1 text-[#64748b]">
                    {selectedBooking.productType === "bus"
                      ? `${selectedBooking.routeName ?? ""} · ${selectedBooking.travelDate ? dateValue(selectedBooking.travelDate) : "—"}`
                      : "Hotel stay"}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-[#f0f2f5] pt-5">
                  <span className="font-bold text-[#64748b]">Total</span>
                  <span className="text-[20px] font-extrabold text-[#111827]">{money(selectedBooking.totalCents, selectedBooking.currency)}</span>
                </div>
                <div className="border-t border-[#f0f2f5] pt-5">
                  <p className="text-[10px] font-bold text-[#94a3b8]">Booking status</p>
                  <p className="mt-1 text-[#111827]">{selectedBooking.status}</p>
                </div>
                <div className="border-t border-[#f0f2f5] pt-5">
                  <p className="text-[10px] font-bold text-[#94a3b8]">Payment status</p>
                  <p className="mt-1 text-[#111827]">{selectedBooking.paymentStatus ?? "—"}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Created</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedBooking.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Last updated</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedBooking.updatedAt)}</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
                >
                  Close
                </button>
                {(selectedBooking.status === "pending" || selectedBooking.status === "confirmed") && (
                  <button
                    type="button"
                    onClick={() => { setCancelBookingId(selectedBooking.reference); setSelectedBooking(null); }}
                    className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b]"
                  >
                    Cancel booking
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* Cancel confirmation slide-over */}
        {cancelBookingId && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setCancelBookingId(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Cancel booking</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm cancellation</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setCancelBookingId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
                <p className="text-[12px] text-[#111827]">Are you sure you want to cancel this booking? This cannot be undone.</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Effect</p>
                  <p className="mt-1 text-[#64748b]">The booking will be cancelled, seats will be released, and any succeeded payment will be refunded.</p>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button
                  type="button"
                  onClick={() => setCancelBookingId(null)}
                  className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleCancel(cancelBookingId!)}
                  disabled={cancelling === cancelBookingId}
                  className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {cancelling === cancelBookingId ? "Cancelling…" : "Confirm cancel"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
