"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  BusIcon,
  ChevronDownIcon,
  SearchIcon,
  XIcon,
} from "@/components/icons";
import { busApi } from "@/lib/api";
import { formatMoney, formatDuration } from "@/lib/format";
import type { Bus } from "@/types/api";

const STATUSES: { value: "active" | "inactive" | "maintenance"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "maintenance", label: "Maintenance" },
];

const TYPES = ["standard", "luxury", "vip", "economy"];

function statusTone(status: string) {
  if (status === "active") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "maintenance") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function busTypeLabel(type: string) {
  const labels: Record<string, string> = {
    standard: "Standard",
    luxury: "Luxury",
    vip: "VIP",
    economy: "Economy",
  };
  return labels[type] ?? type;
}

function dateValue(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type AdminBusesProps = {
  initialBuses: Bus[];
  operators: { id: string; slug: string; name: string; rating: number }[];
  totalSchedules: number;
};

export default function AdminBuses({
  initialBuses,
  operators,
  totalSchedules,
}: AdminBusesProps) {
  const [buses, setBuses] = useState<Bus[]>(initialBuses);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sortBy, setSortBy] = useState<"registrationNumber" | "name" | "status" | "createdAt">("registrationNumber");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [selectedBus, setSelectedBus] = useState<Bus | null>(null);
  const [editBus, setEditBus] = useState<Bus | null>(null);
  const [deleteBusId, setDeleteBusId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [createBusOpen, setCreateBusOpen] = useState(false);

  const visible = useMemo(() => {
    let result = buses.filter((bus) => {
      const text = `${bus.registrationNumber} ${bus.name} ${bus.operatorName}`.toLowerCase();
      const matchesQuery = text.includes(query.toLowerCase());
      const matchesOperator = operatorFilter ? bus.operatorId === operatorFilter : true;
      const matchesStatus = statusFilter ? bus.status === statusFilter : true;
      const matchesType = typeFilter ? bus.busType === typeFilter : true;
      return matchesQuery && matchesOperator && matchesStatus && matchesType;
    });

    result = [...result].sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      const comparison = String(aVal).localeCompare(String(bVal));
      return sortDir === "asc" ? comparison : -comparison;
    });
    return result;
  }, [buses, query, operatorFilter, statusFilter, typeFilter, sortBy, sortDir]);

  const activeCount = buses.filter((b) => b.status === "active").length;
  const inactiveCount = buses.filter((b) => b.status === "inactive").length;
  const maintenanceCount = buses.filter((b) => b.status === "maintenance").length;
  const operatingCount = buses.filter((b) => b.status === "active" && b.scheduleCount > 0).length;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await busApi.listBuses({
          query: query || undefined,
          operatorId: operatorFilter || undefined,
          status: statusFilter || undefined,
          busType: typeFilter || undefined,
          sortBy,
          sortDir,
        });
        if (!cancelled) setBuses(fetched);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load buses.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, operatorFilter, statusFilter, typeFilter, sortBy, sortDir]);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const next: "active" | "inactive" | "maintenance" =
      currentStatus === "active" ? "inactive" : "active";
    setLoading(true);
    try {
      const updated = await busApi.updateBus(id, { status: next });
      setBuses((prev) => prev.map((b) => (b.id === id ? updated : b)));
      if (selectedBus?.id === id) setSelectedBus(updated);
      if (editBus?.id === id) setEditBus(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update bus status.");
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
            <span className="text-[12px] font-extrabold text-[#111827]">Bus fleet</span>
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
              Fleet management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Bus fleet
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Register, track, and manage your buses and their operational status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateBusOpen(true)}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
          >
            <BusIcon className="h-4 w-4 mr-2" /> Register bus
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

        {/* Stats */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Total buses</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{buses.length}</p>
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
            <p className="text-[11px] font-bold text-[#94a3b8]">Maintenance</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#b45309]">{maintenanceCount}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Scheduled trips</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{totalSchedules}</p>
          </article>
        </section>

        {/* Search & filter toolbar */}
        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Fleet directory</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">
                {visible.length} of {buses.length} bus{ buses.length === 1 ? "" : "s"}{" "}
                {loading ? "loading…" : ""}
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
                <SearchIcon className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search registration, name or operator"
                  className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]"
                />
              </label>
              <select
                value={operatorFilter}
                onChange={(event) => setOperatorFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[220px]"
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
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[160px]"
              >
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[12px] font-semibold text-[#111827] outline-none sm:w-[140px]"
              >
                <option value="">All types</option>
                {TYPES.map((type) => (
                  <option key={type} value={type}>
                    {busTypeLabel(type)}
                  </option>
                ))}
              </select>
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSortBy(sortBy === "registrationNumber" ? "registrationNumber" : sortBy);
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
                  <th className="px-5 py-3">Registration</th>
                  <th className="px-5 py-3">Bus name</th>
                  <th className="px-5 py-3">Operator</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Capacity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Trips</th>
                  <th className="px-5 py-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {visible.map((bus) => (
                  <tr
                    key={bus.id}
                    className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                  >
                    <td className="px-5 py-4 font-mono text-[11px] font-bold text-[#111827]">
                      {bus.registrationNumber}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{bus.name}</p>
                      <p className="mt-0.5 text-[10px] text-[#94a3b8]">
                        {bus.model} · {dateValue(bus.createdAt)}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{bus.operatorName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-[11px] font-bold text-[#64748b] capitalize">
                        {busTypeLabel(bus.busType)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{bus.seatCapacity}</p>
                      <p className="mt-0.5 text-[10px] text-[#94a3b8]">seats</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(bus.status)}`}
                      >
                        {bus.status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{bus.scheduleCount}</p>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBus(bus)}
                        className="font-extrabold text-[#cf2264] hover:underline mr-3"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditBus(bus)}
                        className="font-extrabold text-[#64748b] hover:text-[#cf2264] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                      No buses match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bus details slide-over */}
        {selectedBus && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedBus(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Bus details</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedBus.name}</h2>
                </div>
                <button type="button" aria-label="Close details" onClick={() => setSelectedBus(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold text-[#94a3b8]">Registration</p>
                <p className="mt-1 font-mono text-[13px] font-bold text-[#111827]">{selectedBus.registrationNumber}</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedBus.operatorName}</p>
                  <p className="mt-1 text-[11px] text-[#64748b]">{selectedBus.operatorSlug}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Model</p>
                    <p className="mt-1 font-bold text-[#334155]">{selectedBus.model || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Type</p>
                    <p className="mt-1 font-bold text-[#334155] capitalize">{busTypeLabel(selectedBus.busType)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Seat capacity</p>
                    <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selectedBus.seatCapacity}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Scheduled trips</p>
                    <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selectedBus.scheduleCount}</p>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                  <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(selectedBus.status)}`}>
                    {selectedBus.status}
                  </span>
                </div>
                {selectedBus.amenities.length > 0 && (
                  <div className="border-t border-[#f0f2f5] pt-5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {selectedBus.amenities.map((amenity) => (
                        <span key={amenity} className="rounded-md bg-[#f0fdf4] px-2.5 py-0.5 text-[10px] font-semibold text-[#16a34a] capitalize">
                          {amenity.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Registered</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedBus.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Last updated</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedBus.updatedAt)}</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => { setEditBus(selectedBus); setSelectedBus(null); }} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">
                  Edit bus
                </button>
                <button type="button" onClick={() => { setDeleteBusId(selectedBus.id); setSelectedBus(null); }} className="rounded-lg border border-[#fee2e2] px-4 py-2 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]">
                  Delete
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Edit bus form slide-over */}
        {editBus && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setEditBus(null)}>
            <aside key={editBus.id} className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Edit bus</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{editBus.name}</h2>
                </div>
                <button type="button" aria-label="Close editor" onClick={() => setEditBus(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const name = formData.get("name") as string;
                const operatorId = formData.get("operatorId") as string;
                const model = formData.get("model") as string;
                const busType = formData.get("busType") as string;
                const seatCapacity = Number(formData.get("seatCapacity"));
                const status = formData.get("status") as string;
                const amenitiesRaw = formData.get("amenities") as string;
                const amenities = amenitiesRaw.split(",").map((a) => a.trim()).filter(Boolean);

                setLoading(true);
                try {
                  const updated = await busApi.updateBus(editBus.id, {
                    name,
                    operatorId,
                    model,
                    busType,
                    seatCapacity,
                    amenities,
                    status,
                  });
                  setBuses((prev) => prev.map((b) => (b.id === editBus.id ? updated : b)));
                  setEditBus(null);
                  if (selectedBus?.id === editBus.id) setSelectedBus(updated);
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Failed to update bus.");
                } finally {
                  setLoading(false);
                }
              }}>
                <div className="mt-7 space-y-4 text-[13px]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus name</p>
                    <input name="name" defaultValue={editBus.name} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
                    <select name="operatorId" defaultValue={editBus.operatorId} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {operators.map((op) => (
                        <option key={op.id} value={op.id}>{op.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Model</p>
                    <input name="model" defaultValue={editBus.model} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus type</p>
                      <select name="busType" defaultValue={editBus.busType} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                        {TYPES.map((type) => (
                          <option key={type} value={type}>{busTypeLabel(type)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Seat capacity</p>
                      <input type="number" name="seatCapacity" defaultValue={editBus.seatCapacity} min="1" max="100" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities (comma separated)</p>
                    <input name="amenities" defaultValue={editBus.amenities.join(", ")} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">Example: wifi, usb, ac, reclining_seats</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operational status</p>
                    <select name="status" defaultValue={editBus.status} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-8 flex gap-2">
                  <button type="button" onClick={() => setEditBus(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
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

        {/* Create bus slide-over */}
        {createBusOpen && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setCreateBusOpen(false)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Register bus</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">New bus</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setCreateBusOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const registrationNumber = formData.get("registrationNumber") as string;
                const name = formData.get("name") as string;
                const operatorId = formData.get("operatorId") as string;
                const model = formData.get("model") as string || undefined;
                const busType = formData.get("busType") as string || undefined;
                const seatCapacity = Number(formData.get("seatCapacity")) || undefined;
                const amenitiesRaw = formData.get("amenities") as string;
                const amenities = amenitiesRaw.split(",").map((a) => a.trim()).filter(Boolean);
                const status = formData.get("status") as string;

                setLoading(true);
                try {
                  const created = await busApi.createBus({
                    registrationNumber,
                    name,
                    operatorId,
                    model,
                    busType,
                    seatCapacity,
                    amenities,
                    status,
                  });
                  setBuses((prev) => [created, ...prev]);
                  setCreateBusOpen(false);
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Failed to create bus.");
                } finally {
                  setLoading(false);
                }
              }}>
                <div className="mt-7 space-y-4 text-[13px]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Registration number</p>
                    <input name="registrationNumber" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">Unique plate number, e.g. KBC 123A</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus name</p>
                    <input name="name" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
                    <select name="operatorId" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      <option value="">Select operator</option>
                      {operators.map((op) => (
                        <option key={op.id} value={op.id}>{op.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Model</p>
                    <input name="model" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus type</p>
                      <select name="busType" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                        {TYPES.map((type) => (
                          <option key={type} value={type}>{busTypeLabel(type)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Seat capacity</p>
                      <input type="number" name="seatCapacity" min="1" max="100" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities (comma separated)</p>
                    <input name="amenities" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">Example: wifi, usb, ac, reclining_seats</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operational status</p>
                    <select name="status" defaultValue="active" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-8 flex gap-2">
                  <button type="button" onClick={() => setCreateBusOpen(false)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                    Cancel
                  </button>
                  <button type="submit" disabled={loading} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:opacity-60 disabled:cursor-not-allowed">
                    {loading ? "Creating…" : "Create bus"}
                  </button>
                </div>
              </form>
            </aside>
          </div>
        )}

        {/* Delete confirmation slide-over */}
        {deleteBusId && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setDeleteBusId(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Delete bus</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm deletion</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setDeleteBusId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
                <p className="text-[12px] text-[#111827]">Are you sure you want to delete this bus? This cannot be undone.</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Reason</p>
                  <p className="mt-1 text-[#64748b]">A bus cannot be deleted if it is assigned to one or more schedules.</p>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setDeleteBusId(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                  Cancel
                </button>
                <button type="button" onClick={async () => {
                  setDeleting(deleteBusId);
                  try {
                    await busApi.deleteBus(deleteBusId!);
                    setBuses((prev) => prev.filter((b) => b.id !== deleteBusId));
                    setDeleteBusId(null);
                    setDeleting(null);
                  } catch (err: unknown) {
                    setDeleting(null);
                    setError(err instanceof Error ? err.message : "Failed to delete bus.");
                  }
                }} disabled={deleting === deleteBusId} className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed">
                  {deleting === deleteBusId ? "Deleting…" : "Delete bus"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}



