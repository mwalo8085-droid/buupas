"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, SearchIcon, XIcon } from "@/components/icons";
import { trainApi } from "@/lib/api";
import type { TrainStation } from "@/types/api";

const STATUSES: { value: "active" | "inactive"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

type AdminTrainStationsProps = {
  initialStations: TrainStation[];
};

export default function AdminTrainStations({
  initialStations,
}: AdminTrainStationsProps) {
  const [stations, setStations] = useState<TrainStation[]>(initialStations);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedStation, setSelectedStation] = useState<TrainStation | null>(null);
  const [editStation, setEditStation] = useState<TrainStation | null>(null);
  const [deleteStationId, setDeleteStationId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const visible = useMemo(() => {
    let result = stations.filter((station) => {
      const text = `${station.name} ${station.code} ${station.fullName}`.toLowerCase();
      const matchesQuery = text.includes(query.toLowerCase());
      const matchesStatus = statusFilter ? station.status === statusFilter : true;
      return matchesQuery && matchesStatus;
    });

    result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [stations, query, statusFilter]);

  const activeCount = stations.filter((s) => s.status === "active").length;
  const inactiveCount = stations.filter((s) => s.status === "inactive").length;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await trainApi.listStations();
        if (!cancelled) setStations(fetched);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load stations.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const next: "active" | "inactive" = currentStatus === "active" ? "inactive" : "active";
    setLoading(true);
    try {
      const updated = await trainApi.updateStation(id, { status: next });
      setStations((prev) => prev.map((s) => (s.id === id ? updated : s)));
      if (selectedStation?.id === id) setSelectedStation(updated);
      if (editStation?.id === id) setEditStation(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update station status.");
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
            <span className="text-[12px] font-extrabold text-[#111827]">Train Stations</span>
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
              Train station management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Train Stations
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Manage train stations for the Madaraka Express rail network.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditStation(null)}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
          >
            Add station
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
            <p className="text-[11px] font-bold text-[#94a3b8]">Total stations</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{stations.length}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Active</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#15803d]">{activeCount}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Inactive</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#64748b]">{inactiveCount}</p>
          </article>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Station directory</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">
                {visible.length} of {stations.length} station{stations.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
                <SearchIcon className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search station name, code"
                  className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]"
                />
              </label>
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
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Station name</th>
                  <th className="px-5 py-3">Full name</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {visible.map((station) => (
                  <tr
                    key={station.id}
                    className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                  >
                    <td className="px-5 py-4 font-mono text-[11px] font-bold text-[#111827]">
                      {station.code}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{station.name}</p>
                    </td>
                    <td className="px-5 py-4 text-[12px] text-[#64748b]">{station.fullName}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${station.status === "active" ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                        {station.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedStation(station)}
                        className="font-extrabold text-[#cf2264] hover:underline mr-3"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditStation(station)}
                        className="font-extrabold text-[#64748b] hover:text-[#cf2264] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                      No stations match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Station details slide-over */}
        {selectedStation && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedStation(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Station details</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedStation.name}</h2>
                </div>
                <button type="button" aria-label="Close details" onClick={() => setSelectedStation(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold text-[#94a3b8]">Station code</p>
                <p className="mt-1 font-mono text-[13px] font-bold text-[#111827]">{selectedStation.code}</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Full name</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedStation.fullName}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Status</p>
                    <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${selectedStation.status === "active" ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                      {selectedStation.status}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Created</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{new Date(selectedStation.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => { setEditStation(selectedStation); setSelectedStation(null); }} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">
                  Edit station
                </button>
                <button type="button" onClick={() => { setDeleteStationId(selectedStation.id); setSelectedStation(null); }} className="rounded-lg border border-[#fee2e2] px-4 py-2 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]">
                  Delete
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Edit station form slide-over */}
        {editStation && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setEditStation(null)}>
            <aside key={editStation.id} className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Edit station</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{editStation.name}</h2>
                </div>
                <button type="button" aria-label="Close editor" onClick={() => setEditStation(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const name = formData.get("name") as string;
                const fullName = formData.get("fullName") as string;
                const status = formData.get("status") as "active" | "inactive";

                setLoading(true);
                try {
                  const updated = await trainApi.updateStation(editStation.id, {
                    name,
                    fullName,
                    status,
                  });
                  setStations((prev) => prev.map((s) => (s.id === editStation.id ? updated : s)));
                  setEditStation(null);
                  if (selectedStation?.id === editStation.id) setSelectedStation(updated);
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Failed to update station.");
                } finally {
                  setLoading(false);
                }
              }}>
                <div className="mt-7 space-y-4 text-[13px]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Station name</p>
                    <input name="name" defaultValue={editStation.name} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Full name</p>
                    <input name="fullName" defaultValue={editStation.fullName} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                    <select name="status" defaultValue={editStation.status} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-8 flex gap-2">
                  <button type="button" onClick={() => setEditStation(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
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
        {deleteStationId && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setDeleteStationId(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Delete station</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm deletion</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setDeleteStationId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
                <p className="text-[12px] text-[#111827]">Are you sure you want to delete this station? This cannot be undone.</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Dependencies</p>
                  <p className="mt-1 text-[#64748b]">A station cannot be deleted if it is referenced by one or more routes.</p>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setDeleteStationId(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                  Cancel
                </button>
                <button type="button" onClick={async () => {
                  setDeleting(deleteStationId);
                  try {
                    await trainApi.deleteStation(deleteStationId!);
                    setStations((prev) => prev.filter((s) => s.id !== deleteStationId));
                    setDeleteStationId(null);
                    setDeleting(null);
                  } catch (err: unknown) {
                    setDeleting(null);
                    setError(err instanceof Error ? err.message : "Failed to delete station.");
                  }
                }} disabled={deleting === deleteStationId} className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed">
                  {deleting === deleteStationId ? "Deleting…" : "Delete station"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
