"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BusIcon, SearchIcon, XIcon } from "@/components/icons";
import AdminNewTrip from "@/components/AdminNewTrip";
import AdminSeatManager from "@/components/AdminSeatManager";
import { adminSeatApi, scheduleApi } from "@/lib/api";
import { formatDuration, formatMoney, formatTime } from "@/lib/format";
import type { Schedule } from "@/types/api";

const STATUSES: { value: "active" | "inactive" | "cancelled"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "cancelled", label: "Cancelled" },
];

function statusTone(status: string) {
  if (status === "active") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "cancelled") return "bg-[#f1f5f9] text-[#64748b]";
  return "bg-[#fef3c7] text-[#b45309]";
}

function dateValue(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type AdminSchedulesProps = {
  initialSchedules: Schedule[];
};

export default function AdminSchedules({ initialSchedules }: AdminSchedulesProps) {
  const [schedules, setSchedules] = useState<Schedule[]>(initialSchedules);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [routeFilter, setRouteFilter] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [busFilter, setBusFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState<keyof Schedule>("departTime");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [selectedSchedule, setSelectedSchedule] = useState<Schedule | null>(null);
  const [editSchedule, setEditSchedule] = useState<Schedule | null>(null);
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [deleteScheduleId, setDeleteScheduleId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [blockCounts, setBlockCounts] = useState<Record<string, number>>({});
  const [seatsSchedule, setSeatsSchedule] = useState<Schedule | null>(null);
  const visible = useMemo(() => {
  let result = schedules.filter((schedule) => {
    const text = `${schedule.routeName} ${schedule.operatorName} ${schedule.busRegistrationNumber ?? ""}`.toLowerCase();
    const matchesQuery = text.includes(query.toLowerCase());
    const matchesRoute = routeFilter ? schedule.routeId === routeFilter : true;
    const matchesOperator = operatorFilter ? schedule.operatorId === operatorFilter : true;
    const matchesBus = busFilter ? schedule.busId === busFilter : true;
    const matchesStatus = statusFilter ? schedule.status === statusFilter : true;
    return matchesQuery && matchesRoute && matchesOperator && matchesBus && matchesStatus;
  });

  result = [...result].sort((a, b) => {
    const aVal = a[sortBy];
    const bVal = b[sortBy];
    const comparison = String(aVal ?? "").localeCompare(String(bVal ?? ""));
    return sortDir === "asc" ? comparison : -comparison;
  });
  return result;
}, [schedules, query, routeFilter, operatorFilter, busFilter, statusFilter, sortBy, sortDir]);

const activeCount = schedules.filter((s) => s.status === "active").length;
const inactiveCount = schedules.filter((s) => s.status === "inactive").length;
const cancelledCount = schedules.filter((s) => s.status === "cancelled").length;
const totalSeats = schedules.reduce((sum, s) => sum + s.totalSeats, 0);
const totalAvailable = schedules.reduce((sum, s) => sum + (s.totalSeats - s.amenities.length), 0);

const routes = useMemo(() => {
  const map = new Map<string, { id: string; name: string }>();
  for (const s of schedules) {
    map.set(s.routeId, { id: s.routeId, name: s.routeName });
  }
  return Array.from(map.values());
}, [schedules]);

const operators = useMemo(() => {
  const map = new Map<string, { id: string; name: string }>();
  for (const s of schedules) {
    map.set(s.operatorId, { id: s.operatorId, name: s.operatorName });
  }
  return Array.from(map.values());
}, [schedules]);

const buses = useMemo(() => {
  const map = new Map<string, { id: string; name: string; registrationNumber: string | null }>();
  for (const s of schedules) {
    if (s.busId) {
      map.set(s.busId, {
        id: s.busId,
        name: s.busName ?? "Unknown",
        registrationNumber: s.busRegistrationNumber,
      });
    }
  }
  return Array.from(map.values());
}, [schedules]);

useEffect(() => {
  let cancelled = false;
  (async () => {
    setLoading(true);
    setError(null);
    try {
      const fetched = await scheduleApi.listSchedules({
        query: query || undefined,
        routeId: routeFilter || undefined,
        operatorId: operatorFilter || undefined,
        busId: busFilter || undefined,
        status: statusFilter || undefined,
        sortBy,
        sortDir,
      });
      if (!cancelled) setSchedules(fetched);
    } catch (err: unknown) {
      if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load schedules.");
    } finally {
      if (!cancelled) setLoading(false);
    }
  })();
  return () => {
    cancelled = true;
  };
}, [query, routeFilter, operatorFilter, busFilter, statusFilter, sortBy, sortDir]);

useEffect(() => {
  const controller = new AbortController();
  adminSeatApi
    .counts(controller.signal)
    .then((counts) => {
      if (!controller.signal.aborted) setBlockCounts(counts);
    })
    .catch(() => {
      // The blocked-seat badges are optional; the list still works without them.
    });
  return () => controller.abort();
}, []);

const blockedSchedules = schedules.filter((s) => (blockCounts[s.id] ?? 0) > 0);
const totalBlocked = schedules.reduce((sum, s) => sum + (blockCounts[s.id] ?? 0), 0);

const handleToggleStatus = async (id: string, currentStatus: string) => {
  const next: "active" | "inactive" | "cancelled" =
    currentStatus === "active" ? "inactive" : "active";
  setLoading(true);
  try {
    const updated = await scheduleApi.updateSchedule(id, { status: next });
    setSchedules((prev) => prev.map((s) => (s.id === id ? updated : s)));
    if (selectedSchedule?.id === id) setSelectedSchedule(updated);
    if (editSchedule?.id === id) setEditSchedule(updated);
  } catch (err: unknown) {
    setError(err instanceof Error ? err.message : "Failed to update schedule status.");
  } finally {
    setLoading(false);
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
          <span className="text-[12px] font-extrabold text-[#111827]">Schedules</span>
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
            Schedule management
          </p>
          <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
            Schedules
          </h1>
          <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
            Create and manage bus trips using existing routes, operators, and buses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewTripOpen(true)}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
        >
          <BusIcon className="h-4 w-4 mr-2" /> New trip
        </button>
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

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Total schedules</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{schedules.length}</p>
        </article>
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Active</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#15803d]">{activeCount}</p>
        </article>
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Inactive</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#64748b]">{inactiveCount}</p>
        </article>
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Cancelled</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#b45309]">{cancelledCount}</p>
        </article>
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Total capacity</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{totalSeats}</p>
        </article>
        <article className="rounded-2xl border border-[#ddd6fe] bg-[#f5f3ff] p-5">
          <p className="text-[11px] font-bold text-[#7c3aed]">Seats blocked daily</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#6d28d9]">{totalBlocked}</p>
        </article>
      </section>

      <section className="mt-8 rounded-2xl border border-[#ddd6fe] bg-[#faf9ff] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-[16px] font-extrabold text-[#111827]">Seat availability</h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-5 text-[#64748b]">
              Make a bus look as full as it really is. Block seats on any schedule, either by clicking them or by
              entering a percentage, and they show as taken on every day the trip runs. Press{" "}
              <b className="text-[#6d28d9]">Seats</b> on a row below to start.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#6d28d9] ring-1 ring-[#ddd6fe]">
            {blockedSchedules.length} schedule{blockedSchedules.length === 1 ? "" : "s"} with blocked seats
          </span>
        </div>
        {blockedSchedules.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {blockedSchedules.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSeatsSchedule(s)}
                className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#475569] ring-1 ring-[#e2e8f0] hover:ring-[#7c3aed]"
              >
                {s.routeName} · {formatTime(`2000-01-01T${s.departTime}:00+03:00`)} ·{" "}
                <span className="text-[#6d28d9]">{blockCounts[s.id]}/{s.totalSeats} blocked</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h2 className="text-[16px] font-extrabold text-[#111827]">Trip schedule directory</h2>
            <p className="mt-1 text-[12px] text-[#94a3b8]">
              {visible.length} of {schedules.length} schedule{schedules.length === 1 ? "" : "s"}{" "}
              {loading ? "loading…" : ""}
            </p>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
              <SearchIcon className="h-4 w-4" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search route, operator, or bus"
                className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]"
              />
            </label>
            <select
              value={routeFilter}
              onChange={(event) => setRouteFilter(event.target.value)}
              className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[200px]"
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
              className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[180px]"
            >
              <option value="">All operators</option>
              {operators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name}
                </option>
              ))}
            </select>
            <select
              value={busFilter}
              onChange={(event) => setBusFilter(event.target.value)}
              className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[180px]"
            >
              <option value="">All buses</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.registrationNumber ?? b.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[140px]"
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSortBy(sortBy === "departTime" ? "departTime" : sortBy);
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
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
              <tr>
                <th className="px-5 py-3">Route</th>
                <th className="px-5 py-3">Operator</th>
                <th className="px-5 py-3">Bus</th>
                <th className="px-5 py-3">Departure</th>
                <th className="px-5 py-3">Duration</th>
                <th className="px-5 py-3">Fare</th>
                <th className="px-5 py-3">Seats</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5]">
              {visible.map((schedule) => (
                <tr
                  key={schedule.id}
                  className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                >
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{schedule.routeName}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{schedule.operatorName}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-mono text-[11px] font-bold text-[#111827]">
                      {schedule.busRegistrationNumber ?? "—"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#94a3b8]">{schedule.busName ?? "—"}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{formatTime(`2000-01-01T${schedule.departTime}:00+03:00`)}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{formatDuration(schedule.durationMin)}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{formatMoney(schedule.priceCents, schedule.currency)}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{schedule.totalSeats}</p>
                    {(blockCounts[schedule.id] ?? 0) > 0 ? (
                      <p className="mt-0.5 text-[10px] font-bold text-[#6d28d9]">
                        {blockCounts[schedule.id]} blocked ({Math.round((blockCounts[schedule.id] / schedule.totalSeats) * 100)}%)
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[10px] text-[#94a3b8]">none blocked</p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(schedule.status)}`}
                    >
                      {schedule.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSeatsSchedule(schedule)}
                      className="mr-3 rounded-lg bg-[#f5f3ff] px-2.5 py-1 font-extrabold text-[#6d28d9] hover:bg-[#ede9fe]"
                    >
                      Seats
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSchedule(schedule)}
                      className="font-extrabold text-[#cf2264] hover:underline mr-3"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditSchedule(schedule)}
                      className="font-extrabold text-[#64748b] hover:text-[#cf2264] hover:underline"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                    No schedules match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seat availability slide-over */}
      {seatsSchedule && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSeatsSchedule(null)}>
          <aside
            key={seatsSchedule.id}
            className="h-full w-full max-w-[520px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#7c3aed]">Seat availability</p>
                <h2 className="mt-1 text-[20px] font-extrabold text-[#111827]">{seatsSchedule.routeName}</h2>
                <p className="mt-1 text-[12px] font-semibold text-[#64748b]">
                  {seatsSchedule.operatorName} · departs {formatTime(`2000-01-01T${seatsSchedule.departTime}:00+03:00`)} daily
                </p>
              </div>
              <button
                type="button"
                aria-label="Close seat availability"
                onClick={() => setSeatsSchedule(null)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-5 rounded-xl bg-[#f5f3ff] px-3 py-2.5 text-[12px] font-semibold leading-5 text-[#5b21b6]">
              This trip runs every day, so blocked seats are taken on all days. Customers can still book the rest.
            </p>
            <AdminSeatManager
              scheduleId={seatsSchedule.id}
              onChange={(count) => setBlockCounts((current) => ({ ...current, [seatsSchedule.id]: count }))}
            />
          </aside>
        </div>
      )}

      {/* Schedule details slide-over */}
      {selectedSchedule && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedSchedule(null)}>
          <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Trip details</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedSchedule.routeName}</h2>
              </div>
              <button type="button" aria-label="Close details" onClick={() => setSelectedSchedule(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
              <p className="text-[11px] font-bold text-[#94a3b8]">Departure time</p>
              <p className="mt-1 font-mono text-[13px] font-bold text-[#111827]">{formatTime(`2000-01-01T${selectedSchedule.departTime}:00+03:00`)}</p>
            </div>

            <div className="mt-6 space-y-5 text-[13px]">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Route</p>
                <p className="mt-1 font-bold text-[#334155]">{selectedSchedule.originName} → {selectedSchedule.destinationName}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Origin</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedSchedule.originName}</p>
                  <p className="mt-1 text-[11px] text-[#64748b]">{selectedSchedule.originCounty ?? ""}, {selectedSchedule.originCountry}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Destination</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedSchedule.destinationName}</p>
                  <p className="mt-1 text-[11px] text-[#64748b]">{selectedSchedule.destinationCounty ?? ""}, {selectedSchedule.destinationCountry}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedSchedule.operatorName}</p>
                  <p className="mt-1 text-[11px] text-[#64748b]">{selectedSchedule.operatorSlug}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus class</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedSchedule.busClass}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Total seats</p>
                  <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selectedSchedule.totalSeats}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Duration</p>
                  <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{formatDuration(selectedSchedule.durationMin)}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(selectedSchedule.status)}`}>
                  {selectedSchedule.status}
                </span>
              </div>
              {selectedSchedule.amenities.length > 0 && (
                <div className="border-t border-[#f0f2f5] pt-5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {selectedSchedule.amenities.map((amenity) => (
                      <span key={amenity} className="rounded-md bg-[#f0fdf4] px-2.5 py-0.5 text-[10px] font-semibold text-[#16a34a] capitalize">
                        {amenity.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Created</p>
                  <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedSchedule.createdAt)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Last updated</p>
                  <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedSchedule.updatedAt)}</p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex gap-2">
              <button type="button" onClick={() => { setEditSchedule(selectedSchedule); setSelectedSchedule(null); }} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">
                Edit schedule
              </button>
              <button type="button" onClick={() => { setDeleteScheduleId(selectedSchedule.id); setSelectedSchedule(null); }} className="rounded-lg border border-[#fee2e2] px-4 py-2 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]">
                Delete
              </button>
            </div>
          </aside>
        </div>
      )}

      {newTripOpen && (
        <AdminNewTrip
          onClose={() => setNewTripOpen(false)}
          onCreated={(created) => {
            setSchedules((prev) => [created, ...prev]);
            setNewTripOpen(false);
          }}
        />
      )}

      {/* Edit schedule form slide-over */}
      {editSchedule && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setEditSchedule(null)}>
          <aside key={editSchedule.id} className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Edit schedule</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{editSchedule.routeName}</h2>
              </div>
              <button type="button" aria-label="Close editor" onClick={() => setEditSchedule(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={async (event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const departTime = formData.get("departTime") as string;
              const durationMin = Number(formData.get("durationMin"));
              const priceCents = Number(formData.get("priceCents"));
              const currency = formData.get("currency") as string || null;
              const busClass = formData.get("busClass") as string || null;
              const totalSeats = Number(formData.get("totalSeats"));
              const amenitiesRaw = formData.get("amenities") as string;
              const amenities = amenitiesRaw.split(",").map((a) => a.trim()).filter(Boolean);
              const busId = formData.get("busId") as string || null;
              const status = formData.get("status") as "active" | "inactive" | "cancelled";

              setLoading(true);
              try {
                const updated = await scheduleApi.updateSchedule(editSchedule.id, {
                  departTime,
                  durationMin,
                  priceCents,
                  currency,
                  busClass,
                  totalSeats,
                  amenities,
                  busId,
                  status,
                });
                setSchedules((prev) => prev.map((s) => (s.id === editSchedule.id ? updated : s)));
                setEditSchedule(null);
                if (selectedSchedule?.id === editSchedule.id) setSelectedSchedule(updated);
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : "Failed to update schedule.");
              } finally {
                setLoading(false);
              }
            }}>
              <div className="mt-7 space-y-4 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Departure time (HH:MM)</p>
                  <input name="departTime" type="time" defaultValue={editSchedule.departTime} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Duration (minutes)</p>
                    <input type="number" name="durationMin" defaultValue={editSchedule.durationMin} min="1" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Fare</p>
                    <input type="number" name="priceCents" defaultValue={editSchedule.priceCents} min="0" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Currency</p>
                  <input name="currency" defaultValue={editSchedule.currency} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus class</p>
                  <input name="busClass" defaultValue={editSchedule.busClass} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Total seats</p>
                    <input type="number" name="totalSeats" defaultValue={editSchedule.totalSeats} min="1" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities (comma separated)</p>
                  <input name="amenities" defaultValue={editSchedule.amenities.join(", ")} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  <p className="mt-1 text-[10px] text-[#94a3b8]">Example: wifi, usb, ac, reclining_seats</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus ID (optional)</p>
                  <input name="busId" defaultValue={editSchedule.busId ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  <p className="mt-1 text-[10px] text-[#94a3b8]">Leave blank for no bus assignment</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                  <select name="status" defaultValue={editSchedule.status} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setEditSchedule(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:opacity-60 disabled:cursor-not-allowed">
                  {loading ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Delete confirmation slide-over */}
      {deleteScheduleId && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setDeleteScheduleId(null)}>
          <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Delete schedule</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm deletion</h2>
              </div>
              <button type="button" aria-label="Close" onClick={() => setDeleteScheduleId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
              <p className="text-[12px] text-[#111827]">Are you sure you want to delete this schedule? This cannot be undone.</p>
            </div>

            <div className="mt-6 space-y-5 text-[13px]">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Dependencies</p>
                <p className="mt-1 text-[#64748b]">A schedule cannot be deleted if it has bookings assigned.</p>
              </div>
            </div>

            <div className="mt-8 flex gap-2">
              <button type="button" onClick={() => setDeleteScheduleId(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                Cancel
              </button>
              <button type="button" onClick={async () => {
                setDeleting(deleteScheduleId);
                try {
                  await scheduleApi.deleteSchedule(deleteScheduleId!);
                  setSchedules((prev) => prev.filter((s) => s.id !== deleteScheduleId));
                  setDeleteScheduleId(null);
                  setDeleting(null);
                } catch (err: unknown) {
                  setDeleting(null);
                  setError(err instanceof Error ? err.message : "Failed to delete schedule.");
                }
              }} disabled={deleting === deleteScheduleId} className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed">
                {deleting === deleteScheduleId ? "Deleting…" : "Delete schedule"}
              </button>
            </div>
          </aside>
        </div>
      )}
      </main>
    </div>
  );
}