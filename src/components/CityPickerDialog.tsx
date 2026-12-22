"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon, XIcon } from "@/components/icons";
import { formatMoney } from "@/lib/format";
import type { BusRoute } from "@/types/api";

// Shown only if the routes cannot be loaded, so the search box still works.
const FALLBACK_CITIES = [
  "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Kitale", "Diani", "Busia",
  "Malaba", "Kampala", "Naivasha", "Thika", "Nyeri", "Meru", "Kakamega",
].map((name) => ({ name, note: "" }));

interface CityPickerDialogProps {
  field: "from" | "to";
  /** Active bus routes from the server; null while loading or if they could not be loaded. */
  routes: BusRoute[] | null;
  /** The departure city already chosen, used to list only the places buses go to from there. */
  from: string;
  onClose: () => void;
  onSelect: (city: string) => void;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function CityPickerDialog({ field, routes, from, onClose, onSelect }: CityPickerDialogProps) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [field, onClose]);

  const { options, subtitle, usingRoutes } = useMemo(() => {
    if (!routes || routes.length === 0) {
      return { options: FALLBACK_CITIES, subtitle: "Kenya and nearby routes", usingRoutes: false };
    }

    if (field === "from") {
      const counts = new Map<string, number>();
      for (const route of routes) counts.set(route.origin.name, (counts.get(route.origin.name) ?? 0) + 1);
      return {
        options: [...counts]
          .map(([name, count]) => ({ name, note: `${count} destination${count === 1 ? "" : "s"}` }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        subtitle: "Cities our buses leave from",
        usingRoutes: true,
      };
    }

    const fromKnown = from.trim() !== "" && routes.some((route) => same(route.origin.name, from));
    const reachable = fromKnown ? routes.filter((route) => same(route.origin.name, from)) : routes;
    const cheapest = new Map<string, number | null>();
    for (const route of reachable) {
      const name = route.destination.name;
      const price = route.fromPriceCents;
      const current = cheapest.get(name);
      if (current === undefined) cheapest.set(name, price);
      else if (price !== null && (current === null || price < current)) cheapest.set(name, price);
    }
    const currency = reachable[0]?.currency ?? "KES";
    return {
      options: [...cheapest]
        .map(([name, price]) => ({ name, note: price === null ? "" : `from ${formatMoney(price, currency)}` }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      subtitle: fromKnown ? `Where our buses go from ${from.trim()}` : "Cities our buses travel to",
      usingRoutes: true,
    };
  }, [routes, field, from]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = options.filter((city) => city.name.toLowerCase().includes(normalizedQuery));

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="city-picker-title"
        className="flex max-h-[min(680px,85vh)] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-[#dbe2ea] bg-white shadow-[0_24px_70px_-24px_rgba(15,23,42,0.5)]"
      >
        <header className="flex items-start justify-between border-b border-[#e8edf3] px-5 py-4">
          <div>
            <h2 id="city-picker-title" className="text-[18px] font-extrabold text-[#0f172a]">
              {field === "from" ? "Choose departure city" : "Choose destination"}
            </h2>
            <p className="mt-1 text-[13px] text-[#64748b]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close city picker"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </header>

        <div className="p-4 pb-2">
          <label className="flex h-11 items-center gap-2.5 rounded-lg border border-[#dbe2ea] px-3 text-[#64748b] focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
            <SearchIcon className="h-4 w-4 shrink-0" />
            <span className="sr-only">Search cities</span>
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search city"
              className="w-full bg-transparent text-[14px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
            />
          </label>
        </div>

        <div className="min-h-0 overflow-y-auto px-2 pb-3" role="listbox" aria-label="Cities">
          {filtered.length > 0 ? (
            filtered.map((city) => (
              <button
                key={city.name}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => onSelect(city.name)}
                className="flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-3 text-left transition-colors hover:bg-[#f8fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span className="text-[14px] font-bold text-[#1e293b]">{city.name}</span>
                <span className="text-right text-[12px] font-medium text-[#64748b]">{city.note}</span>
              </button>
            ))
          ) : (
            <p className="px-3 py-8 text-center text-[14px] text-[#64748b]">
              {usingRoutes && !query.trim() ? "No routes yet." : "No matching cities"}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
