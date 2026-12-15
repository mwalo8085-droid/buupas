"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, SearchIcon, XIcon } from "@/components/icons";
import { trainApi } from "@/lib/api";
import type { Train } from "@/types/api";

const STATUSES: { value: "active" | "inactive" | "maintenance"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "maintenance", label: "Maintenance" },
];

type AdminTrainsProps = {
  initialTrains: Train[];
};

export default function AdminTrains({
  initialTrains,
}: AdminTrainsProps) {
  const [trains, setTrains] = useState<Train[]>(initialTrains);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedTrain, setSelectedTrain] = useState<Train | null>(null);
  const [editTrain, setEditTrain] = useState<Train | null>(null);
  const [deleteTrainId, setDeleteTrainId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const visible = useMemo(() => {
    let result = trains.filter((train) => {
      const text = `${train.name} ${train.trainNumber} ${train.operatorName}`.toLowerCase();
      const matchesQuery = text.includes(query.toLowerCase());
      const matchesStatus = statusFilter ? train.status === statusFilter : true;
      return matchesQuery && matchesStatus;
    });

    result = [...result].sort((a, b) => a.trainNumber.localeCompare(b.trainNumber));
    return result;
  }, [trains, query, statusFilter]);

  const activeCount = trains.filter((t) => t.status === "active").length;
  const inactiveCount = trains.filter((t) => t.status === "inactive").length;
  const maintenanceCount = trains.filter((t) => t.status === "maintenance").length;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await trainApi.listTrains();
        if (!cancelled) setTrains(fetched);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load trains.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const next: "active" | "inactive" | "maintenance" =
      currentStatus === "active" ? "inactive" : "active";
    setLoading(true);
    try {
      const updated = await trainApi.updateTrain(id, { status: next });
      setTrains((prev) => prev.map((t) => (t.id === id ? updated : t)));
      if (selectedTrain?.id === id) setSelectedTrain(updated);
      if (editTrain?.id === id) setEditTrain(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update train status.");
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
            <span className="text-[12px] font-extrabold text-[#111827]">Trains</span>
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
              Train management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Trains
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Manage trains (trainsets) for the Madaraka Express rail network.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditTrain(null)}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
          >
            Add train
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
            <p className="text-[11px] font-bold text-[#94a3b8]">Total trains</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{trains.length}</p>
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
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Train directory</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">
                {visible.length} of {trains.length} train{trains.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
                <SearchIcon className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search train number, name"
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
            <table className="w-full min-w-[800px] text-left">
              <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Train number</th>
                  <th className="px-5 py-3">Train name</th>
                  <th className="px-5 py-3">Operator</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Capacity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {visible.map((train) => (
                  <tr
                    key={train.id}
                    className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                  >
                    <td className="px-5 py-4 font-mono text-[11px] font-bold text-[#111827]">
                      {train.trainNumber}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{train.name}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{train.operatorName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{train.trainType}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#111827]">{train.seatCapacity}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${train.status === "active" ? "bg-[#dcfce7] text-[#15803d]" : train.status === "maintenance" ? "bg-[#fef3c7] text-[#b45309]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                        {train.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTrain(train)}
                        className="font-extrabold text-[#cf2264] hover:underline mr-3"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditTrain(train)}
                        className="font-extrabold text-[#64748b] hover:text-[#cf2264] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                      No trains match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Train details slide-over */}
        {selectedTrain && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedTrain(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Train details</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedTrain.name}</h2>
                </div>
                <button type="button" aria-label="Close details" onClick={() => setSelectedTrain(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold text-[#94a3b8]">Train number</p>
                <p className="mt-1 font-mono text-[13px] font-bold text-[#111827]">{selectedTrain.trainNumber}</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Train name</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedTrain.name}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
                    <p className="mt-1 font-bold text-[#334155]">{selectedTrain.operatorName}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Type</p>
                    <p className="mt-1 font-bold text-[#334155]">{selectedTrain.trainType}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Seat capacity</p>
                    <p className="mt-1 font-extrabold text-[#334155]">{selectedTrain.seatCapacity}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#94a3b8]">Status</p>
                    <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${selectedTrain.status === "active" ? "bg-[#dcfce7] text-[#15803d]" : selectedTrain.status === "maintenance" ? "bg-[#fef3c7] text-[#b45309]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                      {selectedTrain.status}
                    </span>
                  </div>
                </div>
                <div className="border-t border-[#f0f2f5] pt-5">
                  <p className="text-[10px] font-bold text-[#94a3b8]">Created</p>
                  <p className="mt-1 font-extrabold text-[#334155]">{new Date(selectedTrain.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => { setEditTrain(selectedTrain); setSelectedTrain(null); }} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">
                  Edit train
                </button>
                <button type="button" onClick={() => { setDeleteTrainId(selectedTrain.id); setSelectedTrain(null); }} className="rounded-lg border border-[#fee2e2] px-4 py-2 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]">
                  Delete
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Edit train form slide-over */}
        {editTrain && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setEditTrain(null)}>
            <aside key={editTrain.id} className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Edit train</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{editTrain.name}</h2>
                </div>
                <button type="button" aria-label="Close editor" onClick={() => setEditTrain(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const name = formData.get("name") as string;
                const trainType = formData.get("trainType") as string || null;
                const seatCapacity = Number(formData.get("seatCapacity"));
                const amenitiesRaw = formData.get("amenities") as string;
                const amenities = amenitiesRaw.split(",").map((a) => a.trim()).filter(Boolean);
                const status = formData.get("status") as "active" | "inactive" | "maintenance";

                setLoading(true);
                try {
                  const updated = await trainApi.updateTrain(editTrain.id, {
                    name,
                    trainType,
                    seatCapacity,
                    amenities,
                    status,
                  });
                  setTrains((prev) => prev.map((t) => (t.id === editTrain.id ? updated : t)));
                  setEditTrain(null);
                  if (selectedTrain?.id === editTrain.id) setSelectedTrain(updated);
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Failed to update train.");
                } finally {
                  setLoading(false);
                }
              }}>
                <div className="mt-7 space-y-4 text-[13px]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Train name</p>
                    <input name="name" defaultValue={editTrain.name} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Train type</p>
                    <input name="trainType" defaultValue={editTrain.trainType} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Seat capacity</p>
                    <input type="number" name="seatCapacity" defaultValue={editTrain.seatCapacity} min="1" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities (comma separated)</p>
                    <input name="amenities" defaultValue={editTrain.amenities.join(", ")} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">Example: wifi, usb, ac, reclining_seats</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                    <select name="status" defaultValue={editTrain.status} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-8 flex gap-2">
                  <button type="button" onClick={() => setEditTrain(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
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
        {deleteTrainId && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setDeleteTrainId(null)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Delete train</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm deletion</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setDeleteTrainId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
                <p className="text-[12px] text-[#111827]">Are you sure you want to delete this train? This cannot be undone.</p>
              </div>

              <div className="mt-6 space-y-5 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Dependencies</p>
                  <p className="mt-1 text-[#64748b]">A train cannot be deleted if it has schedules assigned.</p>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setDeleteTrainId(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                  Cancel
                </button>
                <button type="button" onClick={async () => {
                  setDeleting(deleteTrainId);
                  try {
                    await trainApi.deleteTrain(deleteTrainId!);
                    setTrains((prev) => prev.filter((t) => t.id !== deleteTrainId));
                    setDeleteTrainId(null);
                    setDeleting(null);
                  } catch (err: unknown) {
                    setDeleting(null);
                    setError(err instanceof Error ? err.message : "Failed to delete train.");
                  }
                }} disabled={deleting === deleteTrainId} className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed">
                  {deleting === deleteTrainId ? "Deleting…" : "Delete train"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
