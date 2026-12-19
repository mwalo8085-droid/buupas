"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BusIcon, SearchIcon, XIcon } from "@/components/icons";
import OperatorLogoSelector from "@/components/OperatorLogoSelector";
import { busApi } from "@/lib/api";
import { normalizeOperatorLogoUrl } from "@/lib/format";
import type { Operator } from "@/types/api";

const STATUSES: { value: "active" | "inactive"; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

function statusTone(status: string) {
  if (status === "active") return "bg-[#dcfce7] text-[#15803d]";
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

type AdminOperatorsProps = {
  initialOperators: Operator[];
};

export default function AdminOperators({ initialOperators }: AdminOperatorsProps) {
  const [operators, setOperators] = useState<Operator[]>(initialOperators);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState<keyof Operator>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [editOperator, setEditOperator] = useState<Operator | null>(null);
  const [deleteOperatorId, setDeleteOperatorId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [createOperatorOpen, setCreateOperatorOpen] = useState(false);
  const [createLogoUrl, setCreateLogoUrl] = useState<string | null>(null);
  const visible = useMemo(() => {
  let result = operators.filter((operator) => {
    const text = `${operator.name} ${operator.registrationNumber ?? ""} ${operator.contactPerson ?? ""}`.toLowerCase();
    const matchesQuery = text.includes(query.toLowerCase());
    const matchesStatus = statusFilter ? operator.status === statusFilter : true;
    return matchesQuery && matchesStatus;
  });

  result = [...result].sort((a, b) => {
    const aVal = a[sortBy];
    const bVal = b[sortBy];
    const comparison = String(aVal ?? "").localeCompare(String(bVal ?? ""));
    return sortDir === "asc" ? comparison : -comparison;
  });
  return result;
}, [operators, query, statusFilter, sortBy, sortDir]);

const activeCount = operators.filter((o) => o.status === "active").length;
const inactiveCount = operators.filter((o) => o.status === "inactive").length;
const totalBuses = operators.reduce((sum, o) => sum + o.busCount, 0);
const totalSchedules = operators.reduce((sum, o) => sum + o.scheduleCount, 0);

useEffect(() => {
  let cancelled = false;
  (async () => {
    setLoading(true);
    setError(null);
    try {
      const fetched = await busApi.listOperators({
        query: query || undefined,
        status: statusFilter || undefined,
        sortBy,
        sortDir,
      });
      if (!cancelled) setOperators(fetched);
    } catch (err: unknown) {
      if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load operators.");
    } finally {
      if (!cancelled) setLoading(false);
    }
  })();
  return () => {
    cancelled = true;
  };
}, [query, statusFilter, sortBy, sortDir]);

const handleToggleStatus = async (id: string, currentStatus: string) => {
  const next: "active" | "inactive" = currentStatus === "active" ? "inactive" : "active";
  setLoading(true);
  try {
    const updated = await busApi.updateOperator(id, { status: next });
    setOperators((prev) => prev.map((o) => (o.id === id ? updated : o)));
    if (selectedOperator?.id === id) setSelectedOperator(updated);
    if (editOperator?.id === id) setEditOperator(updated);
  } catch (err: unknown) {
    setError(err instanceof Error ? err.message : "Failed to update operator status.");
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
          <span className="text-[12px] font-extrabold text-[#111827]">Operators</span>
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
            Operator management
          </p>
          <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
            Operators
          </h1>
          <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
            Manage transport companies that provide bus services through BuuPass.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOperatorOpen(true)}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58] shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)]"
        >
          <BusIcon className="h-4 w-4 mr-2" /> Register operator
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

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Total operators</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{operators.length}</p>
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
          <p className="text-[11px] font-bold text-[#94a3b8]">Managed buses</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{totalBuses}</p>
        </article>
        <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
          <p className="text-[11px] font-bold text-[#94a3b8]">Scheduled trips</p>
          <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{totalSchedules}</p>
        </article>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <h2 className="text-[16px] font-extrabold text-[#111827]">Operator directory</h2>
            <p className="mt-1 text-[12px] text-[#94a3b8]">
              {visible.length} of {operators.length} operator{operators.length === 1 ? "" : "s"}{" "}
              {loading ? "loading…" : ""}
            </p>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[300px]">
              <SearchIcon className="h-4 w-4" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search company name, registration, contact"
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
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSortBy(sortBy === "name" ? "name" : sortBy);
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
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
              <tr>
                <th className="px-5 py-3">Operator</th>
                <th className="px-5 py-3">Registration</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Buses</th>
                <th className="px-5 py-3">Trips</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5]">
              {visible.map((operator) => (
                <tr
                  key={operator.id}
                  className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      {operator.logoUrl ? (
                        <img
                          src={normalizeOperatorLogoUrl(operator.logoUrl) ?? undefined}
                          alt=""
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fce7f3] text-[11px] font-extrabold text-[#be185d]">
                          {operator.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <p className="font-extrabold text-[#111827]">{operator.name}</p>
                        <p className="mt-0.5 text-[10px] text-[#94a3b8]">{operator.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-mono text-[11px] font-bold text-[#111827]">
                      {operator.registrationNumber ?? "—"}
                    </p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{operator.contactPerson ?? "—"}</p>
                    <p className="mt-0.5 text-[10px] text-[#94a3b8]">{operator.email ?? "—"}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{operator.busCount}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-extrabold text-[#111827]">{operator.scheduleCount}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(operator.status)}`}
                    >
                      {operator.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOperator(operator)}
                      className="font-extrabold text-[#cf2264] hover:underline mr-3"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditOperator(operator)}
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
                    No operators match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Operator details slide-over */}
      {selectedOperator && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelectedOperator(null)}>
          <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Operator profile</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selectedOperator.name}</h2>
              </div>
              <button type="button" aria-label="Close details" onClick={() => setSelectedOperator(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-7 rounded-2xl bg-[#f8fafc] p-4">
              <p className="text-[11px] font-bold text-[#94a3b8]">Registration number</p>
              <p className="mt-1 font-mono text-[13px] font-bold text-[#111827]">{selectedOperator.registrationNumber ?? "—"}</p>
            </div>

            <div className="mt-6 space-y-5 text-[13px]">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Company</p>
                <p className="mt-1 font-bold text-[#334155]">{selectedOperator.name}</p>
                <p className="mt-1 text-[11px] text-[#64748b]">{selectedOperator.slug}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Email</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedOperator.email ?? "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Phone</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedOperator.phone ?? "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Address</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedOperator.address ?? "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Contact person</p>
                  <p className="mt-1 font-bold text-[#334155]">{selectedOperator.contactPerson ?? "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Registered buses</p>
                  <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selectedOperator.busCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Scheduled trips</p>
                  <p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selectedOperator.scheduleCount}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(selectedOperator.status)}`}>
                  {selectedOperator.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5">
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Registered</p>
                  <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedOperator.createdAt)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#94a3b8]">Last updated</p>
                  <p className="mt-1 font-extrabold text-[#334155]">{dateValue(selectedOperator.updatedAt)}</p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex gap-2">
              <button type="button" onClick={() => { setEditOperator(selectedOperator); setSelectedOperator(null); }} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">
                Edit operator
              </button>
              <button type="button" onClick={() => { setDeleteOperatorId(selectedOperator.id); setSelectedOperator(null); }} className="rounded-lg border border-[#fee2e2] px-4 py-2 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]">
                Delete
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Edit operator form slide-over */}
      {editOperator && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setEditOperator(null)}>
          <aside key={editOperator.id} className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Edit operator</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{editOperator.name}</h2>
              </div>
              <button type="button" aria-label="Close editor" onClick={() => setEditOperator(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={async (event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const name = formData.get("name") as string;
              const slug = formData.get("slug") as string;
              const email = formData.get("email") as string || null;
              const phone = formData.get("phone") as string || null;
              const address = formData.get("address") as string || null;
              const contactPerson = formData.get("contactPerson") as string || null;
              const registrationNumber = formData.get("registrationNumber") as string || null;
              const logoUrl = editOperator?.logoUrl ?? null;
              const rating = Number(formData.get("rating"));
              const status = formData.get("status") as "active" | "inactive";

              setLoading(true);
              try {
                const updated = await busApi.updateOperator(editOperator.id, {
                  slug,
                  name,
                  email,
                  phone,
                  address,
                  contactPerson,
                  registrationNumber,
                  logoUrl,
                  rating,
                  status,
                });
                setOperators((prev) => prev.map((o) => (o.id === editOperator.id ? updated : o)));
                setEditOperator(null);
                if (selectedOperator?.id === editOperator.id) setSelectedOperator(updated);
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : "Failed to update operator.");
              } finally {
                setLoading(false);
              }
            }}>
              <div className="mt-7 space-y-4 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Company name</p>
                  <input name="name" defaultValue={editOperator.name} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Slug</p>
                  <input name="slug" defaultValue={editOperator.slug} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  <p className="mt-1 text-[10px] text-[#94a3b8]">URL-friendly identifier, e.g. modern-coast</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Email</p>
                    <input name="email" type="email" defaultValue={editOperator.email ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Phone</p>
                    <input name="phone" type="tel" defaultValue={editOperator.phone ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Address</p>
                  <input name="address" defaultValue={editOperator.address ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Contact person</p>
                  <input name="contactPerson" defaultValue={editOperator.contactPerson ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Registration number</p>
                  <input name="registrationNumber" defaultValue={editOperator.registrationNumber ?? ""} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Logo URL</p>
                  <OperatorLogoSelector
                    value={editOperator?.logoUrl ?? null}
                    onChange={(logoUrl) =>
                      setEditOperator(editOperator ? { ...editOperator, logoUrl } : null)
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Rating</p>
                    <input type="number" name="rating" defaultValue={editOperator.rating} min="0" max="5" step="0.1" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                    <select name="status" defaultValue={editOperator.status} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setEditOperator(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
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

      {/* Create operator slide-over */}
      {createOperatorOpen && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setCreateOperatorOpen(false)}>
          <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Register operator</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">New transport company</h2>
              </div>
              <button type="button" aria-label="Close" onClick={() => setCreateOperatorOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={async (event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const name = formData.get("name") as string;
              const slug = formData.get("slug") as string;
              const email = formData.get("email") as string || undefined;
              const phone = formData.get("phone") as string || undefined;
              const address = formData.get("address") as string || undefined;
              const contactPerson = formData.get("contactPerson") as string || undefined;
              const registrationNumber = formData.get("registrationNumber") as string || undefined;
              const logoUrl = createLogoUrl;
              const rating = Number(formData.get("rating")) || 0;
              const status = formData.get("status") as "active" | "inactive";

              setLoading(true);
              try {
                const created = await busApi.createOperator({
                  name,
                  slug,
                  email,
                  phone,
                  address,
                  contactPerson,
                  registrationNumber,
                  logoUrl,
                  rating,
                  status,
                });
                setOperators((prev) => [created, ...prev]);
                setCreateOperatorOpen(false);
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : "Failed to create operator.");
              } finally {
                setLoading(false);
              }
            }}>
              <div className="mt-7 space-y-4 text-[13px]">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Company name</p>
                  <input name="name" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Slug</p>
                  <input name="slug" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  <p className="mt-1 text-[10px] text-[#94a3b8]">URL-friendly identifier, e.g. modern-coast</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Email</p>
                    <input name="email" type="email" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Phone</p>
                    <input name="phone" type="tel" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Address</p>
                  <input name="address" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Contact person</p>
                  <input name="contactPerson" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Registration number</p>
                  <input name="registrationNumber" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Logo URL</p>
                  <OperatorLogoSelector
                    value={createLogoUrl}
                    onChange={setCreateLogoUrl}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Rating</p>
                    <input type="number" name="rating" min="0" max="5" step="0.1" defaultValue="0" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
                    <select name="status" defaultValue="active" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex gap-2">
                <button type="button" onClick={() => setCreateOperatorOpen(false)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:opacity-60 disabled:cursor-not-allowed">
                  {loading ? "Creating…" : "Create operator"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Delete confirmation slide-over */}
      {deleteOperatorId && (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setDeleteOperatorId(null)}>
          <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#b91c1c]">Delete operator</p>
                <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Confirm deletion</h2>
              </div>
              <button type="button" aria-label="Close" onClick={() => setDeleteOperatorId(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-7 rounded-2xl bg-[#fef2f2] p-4">
              <p className="text-[12px] text-[#111827]">Are you sure you want to delete this operator? This cannot be undone.</p>
            </div>

            <div className="mt-6 space-y-5 text-[13px]">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Dependencies</p>
                <p className="mt-1 text-[#64748b]">An operator cannot be deleted if it has buses or schedules assigned.</p>
              </div>
            </div>

            <div className="mt-8 flex gap-2">
              <button type="button" onClick={() => setDeleteOperatorId(null)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                Cancel
              </button>
              <button type="button" onClick={async () => {
                setDeleting(deleteOperatorId);
                try {
                  await busApi.deleteOperator(deleteOperatorId!);
                  setOperators((prev) => prev.filter((o) => o.id !== deleteOperatorId));
                  setDeleteOperatorId(null);
                  setDeleting(null);
                } catch (err: unknown) {
                  setDeleting(null);
                  setError(err instanceof Error ? err.message : "Failed to delete operator.");
                }
              }} disabled={deleting === deleteOperatorId} className="flex-1 rounded-lg bg-[#b91c1c] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#991b1b] disabled:opacity-60 disabled:cursor-not-allowed">
                {deleting === deleteOperatorId ? "Deleting…" : "Delete operator"}
              </button>
            </div>
          </aside>
        </div>
      )}
      </main>
    </div>
  );
}