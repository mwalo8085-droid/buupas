"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BusIcon, SearchIcon, XIcon } from "@/components/icons";
import { hotelApi } from "@/lib/api";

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

type City = {
  id: string;
  name: string;
  county: string | null;
  country: string;
};

function formatMoney(cents: number | null, currency = "KES") {
  return cents === null ? "—" : `${currency === "KES" ? "KES" : currency} ${(cents / 100).toLocaleString("en-KE")}`;
}

export default function AdminInventory({ kind }: { kind: InventoryKind }) {
  const [query, setQuery] = useState("");
  const [routes, setRoutes] = useState<Route[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCities, setLoadingCities] = useState(true);
  const [failed, setFailed] = useState(false);
  const [createHotelOpen, setCreateHotelOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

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

    if (kind === "hotels") {
      fetch("/api/v1/cities", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Cities request failed");
          return response.json() as Promise<{ cities: City[] }>;
        })
        .then((result) => {
          setCities(result.cities ?? []);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setLoadingCities(false);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoadingCities(false);
        });
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadingCities(false);
    }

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
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">Catalog management</p><h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">{isBuses ? "Bus network" : "Hotels"}</h1><p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">{isBuses ? "Review routes currently available to travellers and monitor the published fare starting points." : "Review published accommodation inventory, ratings, and room availability."}</p></div><button type="button" disabled={kind !== "hotels"} onClick={() => setCreateHotelOpen(true)} className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-[12px] font-extrabold ${kind === "hotels" ? "bg-[#cf2264] text-white hover:bg-[#b81d58]" : "bg-[#e2e8f0] text-[#94a3b8] cursor-not-allowed"}`}>{isBuses ? "Add route" : "Add hotel"} <span className={kind === "hotels" ? "" : "ml-2 rounded bg-white/70 px-1.5 py-0.5 text-[9px]"}>Soon</span></button></div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Published {isBuses ? "routes" : "properties"}</p><p className="mt-2 text-[26px] font-extrabold text-[#111827]">{loading ? "—" : count}</p></div><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Inventory status</p><p className="mt-2 text-[26px] font-extrabold text-[#16a34a]">Live</p></div><div className="rounded-2xl border border-[#e9edf3] bg-white p-5"><p className="text-[11px] font-bold text-[#94a3b8]">Last sync</p><p className="mt-2 text-[18px] font-extrabold text-[#111827]">Just now</p></div></div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white"><div className="flex flex-col justify-between gap-4 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6"><div><h2 className="text-[16px] font-extrabold text-[#111827]">{isBuses ? "Published routes" : "Published properties"}</h2><p className="mt-1 text-[12px] text-[#94a3b8]">Read-only view from the current catalog API.</p></div><label className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 text-[#94a3b8] sm:w-[260px]"><SearchIcon className="h-4 w-4" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isBuses ? "Search routes" : "Search hotels"} className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#111827] outline-none placeholder:text-[#94a3b8]" /></label></div>
          {loading ? <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">Loading catalog…</div> : failed ? <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#b91c1c]">The catalog could not be loaded. Try refreshing this page.</div> : isBuses ? <div className="divide-y divide-[#f0f2f5]">{filteredRoutes.map((route) => <div key={route.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff1f6] text-[#cf2264]"><BusIcon className="h-5 w-5" /></span><div><p className="text-[14px] font-extrabold text-[#111827]">{route.origin.name} <span className="mx-1 text-[#cbd5e1]">→</span> {route.destination.name}</p><p className="mt-1 text-[11px] font-semibold text-[#94a3b8]">{Math.round(route.durationMin / 60)}h {route.durationMin % 60}m journey · Route ID {route.id}</p></div></div><div className="flex items-center gap-7 sm:text-right"><div><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">From</p><p className="mt-1 text-[13px] font-extrabold text-[#111827]">{formatMoney(route.fromPriceCents, route.currency)}</p></div><button type="button" disabled className="rounded-lg border border-[#e2e8f0] px-3 py-2 text-[11px] font-extrabold text-[#94a3b8]">Manage <span className="ml-1 text-[9px]">Soon</span></button></div></div>)}{filteredRoutes.length === 0 && <div className="px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">No routes match your search.</div>}</div> : <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">{filteredHotels.map((hotel) => <article key={hotel.id} className="overflow-hidden rounded-2xl border border-[#e9edf3] bg-white"><div className="relative h-36 bg-[#f1f5f9]"><img src={hotel.image} alt="" className="h-full w-full object-cover" /><span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-1 text-[10px] font-extrabold text-[#111827]">★ {hotel.guestRating.toFixed(1)}</span></div><div className="p-4"><h3 className="text-[14px] font-extrabold text-[#111827]">{hotel.name}</h3><p className="mt-1 text-[11px] font-medium text-[#64748b]">{hotel.city.name} · {hotel.starRating}-star property</p><div className="mt-4 flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a3b8]">From / night</p><p className="mt-1 text-[13px] font-extrabold text-[#111827]">{formatMoney(hotel.fromPricePerNightCents, hotel.currency)}</p></div><span className="text-[10px] font-bold text-[#16a34a]">{hotel.availableRoomTypes} room types</span></div><button type="button" disabled className="mt-4 w-full rounded-lg border border-[#e2e8f0] py-2 text-[11px] font-extrabold text-[#94a3b8]">Manage property <span className="ml-1 text-[9px]">Soon</span></button></div></article>)}{filteredHotels.length === 0 && <div className="col-span-full px-6 py-16 text-center text-[13px] font-semibold text-[#94a3b8]">No hotels match your search.</div>}</div>}
        </section>

        {/* Create hotel slide-over */}
        {kind === "hotels" && createHotelOpen && (
          <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={() => setCreateHotelOpen(false)}>
            <aside className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">Add hotel</p>
                  <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">New property</h2>
                </div>
                <button type="button" aria-label="Close" onClick={() => setCreateHotelOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]">
                  <XIcon className="h-4 w-4" />
                </button>
              </div>

              {createError && (
                <div className="mt-6 rounded-xl bg-[#fef2f2] border border-[#fee2e2] p-4">
                  <p className="text-[12px] font-semibold text-[#b91c1c]">{createError}</p>
                  <button type="button" onClick={() => setCreateError(null)} className="mt-2 text-[11px] font-extrabold text-[#cf2264] underline">
                    Dismiss
                  </button>
                </div>
              )}

              <form onSubmit={async (event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                const name = formData.get("name") as string;
                const slug = formData.get("slug") as string || undefined;
                const cityId = formData.get("cityId") as string;
                const address = formData.get("address") as string;
                const description = formData.get("description") as string;
                const starRating = Number(formData.get("starRating"));
                const guestRating = Number(formData.get("guestRating")) || 0;
                const image = formData.get("image") as string;
                const amenitiesRaw = formData.get("amenities") as string;
                const amenities = amenitiesRaw.split(",").map((a) => a.trim()).filter(Boolean);

                setCreating(true);
                setCreateError(null);
                try {
                  const created = await hotelApi.createHotel({
                    name,
                    slug,
                    cityId,
                    address,
                    description,
                    starRating,
                    guestRating,
                    image,
                    amenities,
                  });
                  setHotels((prev) => [created as Hotel, ...prev]);
                  setCreateHotelOpen(false);
                } catch (err: unknown) {
                  setCreateError(err instanceof Error ? err.message : "Failed to create hotel.");
                } finally {
                  setCreating(false);
                }
              }}>
                <div className="mt-7 space-y-4 text-[13px]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Property name</p>
                    <input name="name" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Slug</p>
                    <input name="slug" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">URL-friendly identifier (auto-generated from name if left blank)</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">City</p>
                    <select name="cityId" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                      <option value="">Select city</option>
                      {loadingCities ? <option disabled>Loading cities…</option> : cities.map((city) => (
                        <option key={city.id} value={city.id}>{city.name}{city.county ? `, ${city.county}` : ""}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Address</p>
                    <input name="address" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Description</p>
                    <textarea name="description" rows={3} className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required></textarea>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Star rating</p>
                      <select name="starRating" defaultValue="4" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <option key={star} value={String(star)}>{star} star{star !== 1 ? "s" : ""}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Guest rating</p>
                      <input type="number" name="guestRating" min="0" max="5" step="0.1" defaultValue="4.0" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Image URL</p>
                    <input name="image" type="url" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" required />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Amenities (comma separated)</p>
                    <input name="amenities" className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]" />
                    <p className="mt-1 text-[10px] text-[#94a3b8]">Example: wifi, pool, spa, gym, breakfast</p>
                  </div>
                </div>
                <div className="mt-8 flex gap-2">
                  <button type="button" onClick={() => setCreateHotelOpen(false)} className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]">
                    Cancel
                  </button>
                  <button type="submit" disabled={creating} className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:opacity-60 disabled:cursor-not-allowed">
                    {creating ? "Creating…" : "Create hotel"}
                  </button>
                </div>
              </form>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
