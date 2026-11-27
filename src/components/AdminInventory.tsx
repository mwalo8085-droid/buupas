"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BusIcon, SearchIcon } from "@/components/icons";

type InventoryKind = "buses" | "hotels";

type Route = {
  id: string;
  origin: { name: string };
  destination: { name: string };
  durationMin: number;
  fromPriceCents: number | null;
  currency: string;
};

type Hotel = {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: { name: string; country: string };
  starRating: number;
  guestRating: number;
  reviewCount: number;
  image: string;
  fromPricePerNightCents: number | null;
  currency: string;
  availableRoomTypes: number;
};

function formatMoney(cents: number | null, currency = "KES") {
  return cents === null ? "—" : `${currency === "KES" ? "KES" : currency} ${(cents / 100).toLocaleString("en-KE")}`;
}

export default function AdminInventory({ kind }: { kind: InventoryKind }) {
  const [query, setQuery] = useState("");
  const [routes, setRoutes] = useState<Route[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const endpoint = kind === "buses" ? "/api/v1/bus/routes" : "/api/v1/hotels";

    fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Inventory request failed");
        return response.json() as Promise<{ routes?: Route[]; hotels?: Hotel[] }>;
      })
      .then((result) => {
        setRoutes(result.routes ?? []);
        setHotels(result.hotels ?? []);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [kind]);

  const filteredRoutes = useMemo(() => routes.filter((route) => `${route.origin.name} ${route.destination.name}`.toLowerCase().includes(query.toLowerCase())), [query, routes]);
  const filteredHotels = useMemo(() => hotels.filter((hotel) => `${hotel.name} ${hotel.city.name}`.toLowerCase().includes(query.toLowerCase())), [hotels, query]);
  const isBuses = kind === "buses";
  const count = isBuses ? routes.length : hotels.length;

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4"><Link href="/admin" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">Admin overview</Link><span className="text-[#cbd5e1]">/</span><span className="text-[12px] font-extrabold text-[#111827]">{isBuses ? "Bus network" : "Hotels"}</span></div>
          <Link href="/" className="hidden text-[12px] font-bold text-[#cf2264] sm:block">Open customer site <ArrowRightIcon className="ml-1 inline h-3 w-3" /></Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">Catalog management</p><h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">{isBuses ? "Bus network" : "Hotels"}</h1><p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">{isBuses ? "Review routes currently available to travellers and monitor the published fare starting points." : "Review published accommodation inventory, ratings, and room availability."}</p></div><button type="button" disabled className="inline-flex h-10 cursor-not-allowed items-center justify-center rounded-xl bg-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#94a3b8]">{isBuses ? "Add route" : "Add hotel"} <span className="ml-2 rounded bg-white/70 px-1.5 py-0.5 text-[9px]">Soon</span></button></div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Published {isBuses ? "routes" : "properties"}</p><p className="mt-2 text-[26px] font-extrabold text-[#111827]">{loading ? "—" : count}</p></div><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Inventory status</p><p className="mt-2 text-[26px] font-extrabold text-[#16a34a]">Live</p></div><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Last sync</p><p className="mt-2 text-[18px] font-extrabold text-[#111827]">Just now</p></div></div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white"><div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6"><div><h2 className="text-[16px] font-extrabold text-[#111827]">{isBuses ? "Published routes" : "Published properties"}</h2><p className="mt-1 text-[12px] text-[#94a3b8]">Read-only view from the current catalog API.</p></div><label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[260px]"><SearchIcon className="h-4 w-4" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isBuses ? "Search routes" : "Search hotels"} className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]" /></label></div>
          {loading ? <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">Loading catalog…</div> : failed ? <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#b91c1c]">The catalog could not be loaded. Try refreshing this page.</div> : isBuses ? <div className="divide-y divide-[#f0f2f5]">{filteredRoutes.map((route) => <div key={route.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff1f6] text-[#cf2264]"><BusIcon className="h-5 w-5" /></span><div><p className="text-[14px] font-extrabold text-[#111827]">{route.origin.name} <span className="mx-1 text-[#cbd5e1]">→</span> {route.destination.name}</p><p className="mt-1 text-[11px] font-semibold text-[#94a3b8]">{Math.round(route.durationMin / 60)}h {route.durationMin % 60}m journey · Route ID {route.id}</p></div></div><div className="flex items-center gap-7 sm:text-right"><div><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">From</p><p className="mt-1 text-[13px] font-extrabold text-[#111827]">{formatMoney(route.fromPriceCents, route.currency)}</p></div><button type="button" disabled className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-[11px] font-extrabold text-[#94a3b8]">Manage <span className="ml-1 text-[9px]">Soon</span></button></div></div>)}{filteredRoutes.length === 0 && <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">No routes match your search.</div>}</div> : <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">{filteredHotels.map((hotel) => <article key={hotel.id} className="overflow-hidden rounded-2xl border border-[#e9edf3] bg-white"><div className="relative h-36 bg-[#f1f5f9]"><img src={hotel.image} alt="" className="h-full w-full object-cover" /><span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-1 text-[10px] font-extrabold text-[#111827]">★ {hotel.guestRating.toFixed(1)}</span></div><div className="p-4"><h3 className="text-[14px] font-extrabold text-[#111827]">{hotel.name}</h3><p className="mt-1 text-[11px] font-medium text-[#64748b]">{hotel.city.name} · {hotel.starRating}-star property</p><div className="mt-4 flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">From / night</p><p className="mt-1 text-[13px] font-extrabold text-[#111827]">{formatMoney(hotel.fromPricePerNightCents, hotel.currency)}</p></div><span className="text-[10px] font-bold text-[#16a34a]">{hotel.availableRoomTypes} room types</span></div><button type="button" disabled className="mt-4 w-full rounded-lg border border-[#e2e8f0] py-2 text-[11px] font-extrabold text-[#94a3b8]">Manage property <span className="ml-1 text-[9px]">Soon</span></button></div></article>)}{filteredHotels.length === 0 && <div className="col-span-full px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">No hotels match your search.</div>}</div>}
        </section>
      </main>
    </div>
  );
}
