"use client";

import Link from "next/link";
import { BusIcon, ArrowRightIcon, XIcon } from "@/components/icons";
import { formatDate } from "@/lib/format";
import type { Operator } from "@/types/api";

function statusTone(status: string) {
  if (status === "active") return "bg-[#dcfce7] text-[#15803d]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function labelValue(label: string, value: string | null) {
  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">{label}</p>
      <p className="mt-1 font-bold text-[#334155]">{value ?? "—"}</p>
    </div>
  );
}

type AdminOperatorProfileProps = {
  initialOperator: Operator;
};

export default function AdminOperatorProfile({ initialOperator }: AdminOperatorProfileProps) {
  const operator = initialOperator;

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link href="/admin/operators" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">
              Operators
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">{operator.name}</span>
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
              Operator profile
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              {operator.name}
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              Manage operator details, view associated buses, and monitor scheduled trips.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/operators"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
            >
              <BusIcon className="h-4 w-4 mr-2" /> Back to operators
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Registration</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827] font-mono">
              {operator.registrationNumber ?? "—"}
            </p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Status</p>
            <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(operator.status)}`}>
              {operator.status}
            </span>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Registered buses</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{operator.busCount}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Scheduled trips</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{operator.scheduleCount}</p>
          </article>
        </div>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Company information</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Core company details and contact information.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2 xl:grid-cols-3">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <div className="flex items-center gap-3">
                {operator.logoUrl ? (
                  <img src={operator.logoUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-lg bg-[#fce7f3] text-[12px] font-extrabold text-[#be185d]">
                    {operator.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-extrabold text-[#111827]">{operator.name}</p>
                  <p className="mt-0.5 text-[10px] text-[#94a3b8]">{operator.slug}</p>
                </div>
              </div>
            </article>
            {labelValue("Rating", `${operator.rating} / 5`)}
            {labelValue("Email", operator.email)}
            {labelValue("Phone", operator.phone)}
            {labelValue("Address", operator.address)}
            {labelValue("Contact person", operator.contactPerson)}
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Registered</p>
              <p className="mt-1 font-bold text-[#334155]">{formatDate(operator.createdAt)}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Last updated</p>
              <p className="mt-1 font-bold text-[#334155]">{formatDate(operator.updatedAt)}</p>
            </article>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Registered buses</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Buses operated by {operator.name}.</p>
            </div>
          </div>
          <div className="overflow-x-auto p-5 sm:p-6">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Registration</th>
                  <th className="px-5 py-3">Bus name</th>
                  <th className="px-5 py-3">Model</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Capacity</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center text-[12px] font-semibold text-[#94a3b8]">
                    Bus details are available on the Bus management page.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
