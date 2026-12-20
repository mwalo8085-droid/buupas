"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, SearchIcon, XIcon } from "@/components/icons";
import AdminTrainScheduleForm from "@/components/AdminTrainScheduleForm";
import { trainApi } from "@/lib/api";
import type { TrainSchedule } from "@/types/api";

const STATUSES: { value: "active" | "inactive" | "cancelled"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "cancelled", label: "Cancelled" },
];

type AdminTrainSchedulesProps = {
  initialSchedules: TrainSchedule[];
};

export default function AdminTrainSchedules({
  initialSchedules,
}: AdminTrainSchedulesProps) {
  const [schedules, setSchedules] = useState<TrainSchedule[]>(initialSchedules);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [routeFilter, setRouteFilter] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedSchedule, setSelectedSchedule] = useState<TrainSchedule | null>(null);
  const [editSchedule, setEditSchedule] = useState<TrainSchedule | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const routes = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of schedules) {
      map.set(s.routeId, s.routeName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [schedules]);

  const operators = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of schedules) {
      map.set(s.operatorId, s.operatorName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [schedules]);

  const visible = useMemo(() => {
    let result = schedules.filter((schedule) => {
      const text = `${schedule.routeName} ${schedule.operatorName}`.toLowerCase();
      const matchesQuery = text.includes(query.toLowerCase());
      const matchesRoute = routeFilter ? schedule.routeId === routeFilter : true;
      const matchesOperator = operatorFilter ? schedule.operatorId === operatorFilter : true;
      const matchesStatus = statusFilter ? schedule.status === statusFilter : true;
      return matchesQuery && matchesRoute && matchesOperator && matchesStatus;
    });

    result = [...result].sort((a, b) => a.departTime.localeCompare(b.departTime));
    return result;
  }, [schedules, query, routeFilter, operatorFilter, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await trainApi.listSchedules({
          query: query || undefined,
          routeId: routeFilter || undefined,
          operatorId: operatorFilter || undefined,
          status: statusFilter || undefined,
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
  }, [query, routeFilter, operatorFilter, statusFilter]);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const next: "active" | "inactive" | "cancelled" =
      currentStatus === "active" ? "inactive" : "active";
    setLoading(true);
    try {
      const updated = await trainApi.updateSchedule(id, { status: next });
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
            <span className="text-[12px] font-extrabold text-[#111827]">Train schedules</span>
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
              Train schedule management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Train schedules
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Manage train schedules (trips) for the Madaraka Express rail network.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditSchedule(null);
              setFormOpen(true);
            }}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
          >
            Add schedule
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

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Total schedules</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{schedules.length}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Active</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#15803d]">{schedules.filter((s) => s.status === "active").length}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Inactive</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#64748b]">{schedules.filter((s) => s.status === "inactive").length}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Cancelled</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#b45309]">{schedules.filter((s) => s.status === "cancelled").length}</p>
          </article>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Schedule directory</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">
                {visible.length} of {schedules.length} schedule{schedules.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
                <SearchIcon className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search route, operator"
                  className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]"
                />
              </label>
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
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Route</th>
                  <th className="px-5 py-3">Operator</th>
                  <th className="px-5 py-3">Departure</th>
                  <th className="px-5 py-3">Arrival</th>
                  <th className="px-5 py-3">Duration</th>
                  <th className="px-5 py-3">Fare</th>
                  <th className="px-5 py-3">Capacity</th>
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
                      <p className="font-extrabold text-[#111827]">{schedule.departTime}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{schedule.arrivalTime}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{schedule.durationMin} min</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{Math.round(schedule.priceCents / 100).toLocaleString("en-KE")}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{schedule.totalSeats}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${schedule.status === "active" ? "bg-[#dcfce7] text-[#15803d]" : schedule.status === "inactive" ? "bg-[#f1f5f9] text-[#64748b]" : "bg-[#fef3c7] text-[#b45309]"}`}>
                        {schedule.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(schedule.id, schedule.status)}
                        className="mr-3 font-extrabold text-[#64748b] hover:text-[#cf2264] hover:underline"
                      >
                        {schedule.status === "active" ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditSchedule(schedule);
                          setFormOpen(true);
                        }}
                        className="font-extrabold text-[#cf2264] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                      {schedules.length === 0
                      ? "No train schedules yet. Press “Add schedule” to put a train on sale."
                      : "No schedules match your filters."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {formOpen && (
        <AdminTrainScheduleForm
          key={editSchedule?.id ?? "new"}
          schedule={editSchedule}
          onClose={() => setFormOpen(false)}
          onSaved={(saved) => {
            setSchedules((prev) =>
              prev.some((item) => item.id === saved.id)
                ? prev.map((item) => (item.id === saved.id ? saved : item))
                : [...prev, saved],
            );
            setFormOpen(false);
          }}
          onDeleted={(id) => {
            setSchedules((prev) => prev.filter((item) => item.id !== id));
            setFormOpen(false);
          }}
        />
      )}
    </div>
  );
}
