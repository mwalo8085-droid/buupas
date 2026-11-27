"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, SearchIcon, UserIcon, XIcon } from "@/components/icons";

type Customer = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  booking_count: number;
  total_spent_cents: number;
  last_booking_at: string | null;
};

function money(cents: number) {
  return `KES ${(cents / 100).toLocaleString("en-KE")}`;
}

function date(value: string) {
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default function AdminCustomers({ customers }: { customers: Customer[] }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const visible = useMemo(() => customers.filter((customer) => `${customer.name ?? ""} ${customer.email ?? ""} ${customer.phone ?? ""}`.toLowerCase().includes(query.toLowerCase())), [customers, query]);

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]"><header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12"><div className="mx-auto flex max-w-[1320px] items-center justify-between"><div className="flex items-center gap-4"><Link href="/admin" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">Admin overview</Link><span className="text-[#cbd5e1]">/</span><span className="text-[12px] font-extrabold text-[#111827]">Customers</span></div><Link href="/" className="hidden text-[12px] font-bold text-[#cf2264] sm:block">Open customer site <ArrowRightIcon className="ml-1 inline h-3 w-3" /></Link></div></header>
      <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">Customer management</p><h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">Customers</h1><p className="mt-2 text-[13px] font-medium text-[#64748b]">Understand your customer base and their booking activity.</p></div><div className="rounded-xl bg-white px-4 py-3 text-right shadow-sm"><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">Total customers</p><p className="mt-1 text-[20px] font-extrabold text-[#111827]">{customers.length}</p></div></div>
        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white"><div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6"><div><h2 className="text-[16px] font-extrabold text-[#111827]">Customer directory</h2><p className="mt-1 text-[12px] text-[#94a3b8]">Registered users and their booking history.</p></div><label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[280px]"><SearchIcon className="h-4 w-4" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customers" className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]" /></label></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead className="bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]"><tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Contact</th><th className="px-5 py-3">Bookings</th><th className="px-5 py-3">Total spend</th><th className="px-5 py-3">Joined</th><th className="px-5 py-3" /></tr></thead><tbody className="divide-y divide-[#f0f2f5]">{visible.map((customer) => <tr key={customer.id} className="text-[12px] font-semibold text-[#475569] hover:bg-[#fcfcfd]"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#fce7f3] text-[11px] font-extrabold text-[#be185d]">{(customer.name ?? customer.email ?? customer.phone ?? "?").slice(0, 1).toUpperCase()}</span><div><p className="font-extrabold text-[#111827]">{customer.name || "Unnamed customer"}</p><p className="mt-0.5 font-mono text-[10px] text-[#94a3b8]">{customer.id.slice(0, 12)}</p></div></div></td><td className="px-5 py-4"><p>{customer.email || "No email"}</p><p className="mt-0.5 text-[10px] text-[#94a3b8]">{customer.phone || "No phone"}</p></td><td className="px-5 py-4 font-extrabold text-[#111827]">{customer.booking_count}</td><td className="px-5 py-4 font-extrabold text-[#111827]">{money(customer.total_spent_cents)}</td><td className="px-5 py-4 whitespace-nowrap">{date(customer.created_at)}</td><td className="px-5 py-4 text-right"><button type="button" onClick={() => setSelected(customer)} className="font-extrabold text-[#cf2264] hover:underline">View profile</button></td></tr>)}</tbody></table>{visible.length === 0 && <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">No customers match your search.</div>}</div></section>
      </main>{selected && <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setSelected(null)}><aside className="h-full w-full max-w-[420px] bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Customer profile</p><h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">{selected.name || "Unnamed customer"}</h2></div><button type="button" aria-label="Close profile" onClick={() => setSelected(null)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]"><XIcon className="h-4 w-4" /></button></div><div className="mt-7 grid h-16 w-16 place-items-center rounded-2xl bg-[#fce7f3] text-[#cf2264]"><UserIcon className="h-7 w-7" /></div><div className="mt-6 space-y-5 text-[13px]"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Contact</p><p className="mt-1 font-bold text-[#334155]">{selected.email || "No email"}</p><p className="mt-1 text-[#64748b]">{selected.phone || "No phone"}</p></div><div className="grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-5"><div><p className="text-[10px] font-bold text-[#94a3b8]">Bookings</p><p className="mt-1 text-[22px] font-extrabold text-[#111827]">{selected.booking_count}</p></div><div><p className="text-[10px] font-bold text-[#94a3b8]">Total spend</p><p className="mt-1 text-[18px] font-extrabold text-[#111827]">{money(selected.total_spent_cents)}</p></div></div><div className="border-t border-[#f0f2f5] pt-5"><p className="text-[10px] font-bold text-[#94a3b8]">Last booking</p><p className="mt-1 font-extrabold text-[#334155]">{selected.last_booking_at ? date(selected.last_booking_at) : "No bookings yet"}</p></div></div></aside></div>}</div>
  );
}
