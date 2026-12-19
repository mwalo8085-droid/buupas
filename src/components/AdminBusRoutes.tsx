
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  SearchIcon,
  XIcon,
} from "@/components/icons";
import { busApi } from "@/lib/api";
import type { AdminBusRoute, City } from "@/types/api";

type Props = {
  initialRoutes: AdminBusRoute[];
  cities: City[];
};

type RouteForm = {
  originCityId: string;
  destinationCityId: string;
  distanceKm: string;
  durationMin: string;
  basePrice: string;
  status: "active" | "inactive";
};

const EMPTY_FORM: RouteForm = {
  originCityId: "",
  destinationCityId: "",
  distanceKm: "",
  durationMin: "",
  basePrice: "",
  status: "active",
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (hours && remaining) return `${hours}h ${remaining}m`;
  if (hours) return `${hours}h`;
  return `${remaining}m`;
}

function statusTone(status: string) {
  return status === "active"
    ? "bg-[#dcfce7] text-[#15803d]"
    : "bg-[#f1f5f9] text-[#64748b]";
}

export default function AdminBusRoutes({
  initialRoutes,
  cities,
}: Props) {
  const [routes, setRoutes] = useState(initialRoutes);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState<
    "origin" | "destination" | "status" | "created_at"
  >("origin");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editRoute, setEditRoute] = useState<AdminBusRoute | null>(null);
  const [form, setForm] = useState<RouteForm>(EMPTY_FORM);

  const activeCount = routes.filter((r) => r.status === "active").length;
  const inactiveCount = routes.length - activeCount;
  const scheduledCount = routes.filter((r) => r.scheduleCount > 0).length;

  useEffect(() => {
    let cancelled = false;

    async function loadRoutes() {
      setLoading(true);
      setError(null);

      try {
        const result = await busApi.listAdminRoutes({
          query: query || undefined,
          status: statusFilter
            ? (statusFilter as "active" | "inactive")
            : undefined,
          sortBy,
          sortDir,
        });

        if (!cancelled) setRoutes(result);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load routes.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRoutes();

    return () => {
      cancelled = true;
    };
  }, [query, statusFilter, sortBy, sortDir]);

  const sortedCities = useMemo(
    () => [...cities].sort((a, b) => a.name.localeCompare(b.name)),
    [cities],
  );

  function openCreateForm() {
    setEditRoute(null);
    setForm(EMPTY_FORM);
    setError(null);
    setFormOpen(true);
  }

  function openEditForm(route: AdminBusRoute) {
    setEditRoute(route);
    setForm({
      originCityId: route.originId,
      destinationCityId: route.destinationId,
      distanceKm: route.distanceKm?.toString() ?? "",
      durationMin: route.durationMin.toString(),
      basePrice: (route.basePriceCents / 100).toString(),
      status: route.status,
    });
    setError(null);
    setFormOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const distance = form.distanceKm.trim()
      ? Number(form.distanceKm)
      : undefined;
    const durationMinutes = Number(form.durationMin);
    const priceCents = Math.round(Number(form.basePrice) * 100);

    if (!form.originCityId || !form.destinationCityId) {
      setError("Select both origin and destination cities.");
      return;
    }

    if (form.originCityId === form.destinationCityId) {
      setError("Origin and destination must be different.");
      return;
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes <= 0
    ) {
      setError("Enter a valid journey duration in minutes.");
      return;
    }

    if (!Number.isFinite(priceCents) || priceCents <= 0) {
      setError("Enter a valid base fare.");
      return;
    }

    if (
      distance !== undefined &&
      (!Number.isFinite(distance) || distance <= 0)
    ) {
      setError("Enter a valid distance or leave it blank.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (editRoute) {
        const updated = await busApi.updateRoute(editRoute.id, {
          originCityId: form.originCityId,
          destinationCityId: form.destinationCityId,
          distanceKm: distance ?? null,
          durationMin: durationMinutes,
          basePriceCents: priceCents,
          currency: editRoute.currency,
          status: form.status,
        });

        setRoutes((previous) =>
          previous.map((route) =>
            route.id === updated.id ? updated : route,
          ),
        );
      } else {
        const created = await busApi.createRoute({
          originCityId: form.originCityId,
          destinationCityId: form.destinationCityId,
          distanceKm: distance,
          durationMin: durationMinutes,
          basePriceCents: priceCents,
          currency: "KES",
          status: form.status,
        });

        setRoutes((previous) => [created, ...previous]);
      }

      setFormOpen(false);
      setEditRoute(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save route.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus(route: AdminBusRoute) {
    const nextStatus =
      route.status === "active" ? "inactive" : "active";

    setLoading(true);
    setError(null);

    try {
      const updated = await busApi.updateRoute(route.id, {
        status: nextStatus,
      });

      setRoutes((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update route.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function deleteRoute(route: AdminBusRoute) {
    if (route.scheduleCount > 0) {
      setError(
        "This route has schedules. Remove or reassign its schedules before deleting it.",
      );
      return;
    }

    if (
      !window.confirm(
        `Delete the route ${route.originName} → ${route.destinationName}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await busApi.deleteRoute(route.id);
      setRoutes((previous) =>
        previous.filter((item) => item.id !== route.id),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete route.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]"
            >
              Admin overview
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">
              Bus routes
            </span>
          </div>

          <Link
            href="/"
            className="hidden text-[12px] font-bold text-[#cf2264] sm:block"
          >
            Open customer site{" "}
            <ArrowRightIcon className="ml-1 inline h-3 w-3" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">
              Network management
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              Bus routes
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Create and manage travel routes, journey durations and base fares.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)] hover:bg-[#b81d58]"
          >
            + Add route
          </button>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-[#fee2e2] bg-[#fef2f2] p-4">
            <p className="text-[12px] font-semibold text-[#b91c1c]">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setError(null)}
              className="mt-2 text-[11px] font-extrabold text-[#cf2264] underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Total routes</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">
              {routes.length}
            </p>
          </article>

          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Active routes</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#15803d]">
              {activeCount}
            </p>
          </article>

          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">
              Routes with schedules
            </p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">
              {scheduledCount}
            </p>
            <p className="mt-1 text-[10px] text-[#94a3b8]">
              {inactiveCount} inactive
            </p>
          </article>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="relative w-full sm:max-w-sm">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search cities..."
                className="h-10 w-full rounded-lg border border-[#e2e8f0] pl-9 pr-3 text-[12px] font-medium outline-none focus:border-[#cf2264]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[12px] font-semibold outline-none"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value as typeof sortBy,
                  )
                }
                className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[12px] font-semibold outline-none"
              >
                <option value="origin">Sort: Origin</option>
                <option value="destination">Sort: Destination</option>
                <option value="status">Sort: Status</option>
                <option value="created_at">Sort: Date created</option>
              </select>

              <button
                type="button"
                onClick={() =>
                  setSortDir((previous) =>
                    previous === "asc" ? "desc" : "asc",
                  )
                }
                className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[12px] font-bold text-[#64748b]"
              >
                {sortDir === "asc" ? "Ascending ↑" : "Descending ↓"}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-[#f8fafc]">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                  <th className="px-6 py-4">Route</th>
                  <th className="px-6 py-4">Distance</th>
                  <th className="px-6 py-4">Duration</th>
                  <th className="px-6 py-4">Base fare</th>
                  <th className="px-6 py-4">Schedules</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f0f2f5]">
                {routes.map((route) => (
                  <tr key={route.id} className="hover:bg-[#fafbfc]">
                    <td className="px-6 py-4">
                      <p className="text-[13px] font-extrabold text-[#111827]">
                        {route.originName} → {route.destinationName}
                      </p>
                      <p className="mt-1 text-[10px] text-[#94a3b8]">
                        {route.originCountry} → {route.destinationCountry}
                      </p>
                    </td>

                    <td className="px-6 py-4 text-[12px] font-semibold text-[#475569]">
                      {route.distanceKm != null
                        ? `${route.distanceKm} km`
                        : "—"}
                    </td>

                    <td className="px-6 py-4 text-[12px] font-semibold text-[#475569]">
                      {duration(route.durationMin)}
                    </td>

                    <td className="px-6 py-4 text-[12px] font-extrabold text-[#111827]">
                      {money(route.basePriceCents, route.currency)}
                    </td>

                    <td className="px-6 py-4 text-[12px] font-semibold text-[#475569]">
                      {route.scheduleCount}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-extrabold ${statusTone(route.status)}`}
                      >
                        {route.status}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-3 text-[11px] font-extrabold">
                        <button
                          type="button"
                          onClick={() => openEditForm(route)}
                          className="text-[#64748b] hover:text-[#cf2264]"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void toggleStatus(route)}
                          className="text-[#64748b] hover:text-[#cf2264] disabled:opacity-50"
                        >
                          {route.status === "active" ? "Disable" : "Activate"}
                        </button>

                        <button
                          type="button"
                          disabled={loading || route.scheduleCount > 0}
                          onClick={() => void deleteRoute(route)}
                          title={
                            route.scheduleCount > 0
                              ? "Cannot delete a route with schedules"
                              : "Delete route"
                          }
                          className="text-[#dc2626] hover:underline disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {routes.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-16 text-center text-[12px] font-semibold text-[#94a3b8]"
                    >
                      {loading
                        ? "Loading routes..."
                        : "No routes found. Add your first bus route."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[#f0f2f5] px-6 py-4 text-[10px] font-semibold text-[#94a3b8]">
            {loading ? "Updating..." : `${routes.length} routes displayed`}
          </div>
        </section>
      </main>

      {formOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#0f172a]/30"
          onClick={() => setFormOpen(false)}
        >
          <aside
            className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">
                  Route management
                </p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">
                  {editRoute ? "Edit route" : "New route"}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close"
                onClick={() => setFormOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            {sortedCities.length < 2 && (
              <p className="mt-6 rounded-xl bg-[#fef3c7] p-3 text-[12px] font-semibold text-[#92400e]">
                At least two cities must exist before creating a route.
              </p>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mt-7 space-y-4 text-[13px]">
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                    Origin city
                  </label>
                  <select
                    value={form.originCityId}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        originCityId: event.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                    required
                  >
                    <option value="">Select origin</option>
                    {sortedCities.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.name}
                        {city.county ? `, ${city.county}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                    Destination city
                  </label>
                  <select
                    value={form.destinationCityId}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        destinationCityId: event.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                    required
                  >
                    <option value="">Select destination</option>
                    {sortedCities
                      .filter((city) => city.id !== form.originCityId)
                      .map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name}
                          {city.county ? `, ${city.county}` : ""}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                      Distance (km)
                    </label>
                    <input
                      type="number"
                      name="distanceKm"
                      min="0.1"
                      step="0.1"
                      value={form.distanceKm}
                      onChange={(event) =>
                        setForm((previous) => ({
                          ...previous,
                          distanceKm: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                      className="mt-1 block w-full rounded-lg border border-[#e2e8f0] px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                      Duration (minutes)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={form.durationMin}
                      onChange={(event) =>
                        setForm((previous) => ({
                          ...previous,
                          durationMin: event.target.value,
                        }))
                      }
                      placeholder="e.g. 480"
                      className="mt-1 block w-full rounded-lg border border-[#e2e8f0] px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                    Base fare (KES)
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.basePrice}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        basePrice: event.target.value,
                      }))
                    }
                    placeholder="e.g. 1500"
                    className="mt-1 block w-full rounded-lg border border-[#e2e8f0] px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                    required
                  />
                  <p className="mt-1 text-[10px] text-[#94a3b8]">
                    This is the starting fare for this route. Individual schedules may use their own fares.
                  </p>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                    Route status
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        status: event.target.value as "active" | "inactive",
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-3 text-[12px] font-semibold outline-none focus:border-[#cf2264]"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="mt-8 flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-3 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={loading || sortedCities.length < 2}
                  className="flex-1 rounded-lg bg-[#cf2264] px-4 py-3 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? "Saving..."
                    : editRoute
                      ? "Save changes"
                      : "Create route"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
