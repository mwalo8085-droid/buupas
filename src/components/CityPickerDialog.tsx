"use client";

import { useEffect, useRef, useState } from "react";
import { SearchIcon, XIcon } from "@/components/icons";

const CITIES = [
  { name: "Nairobi", county: "Nairobi County" },
  { name: "Mombasa", county: "Kenya Coast" },
  { name: "Kisumu", county: "Lake Victoria" },
  { name: "Nakuru", county: "Rift Valley" },
  { name: "Eldoret", county: "Rift Valley" },
  { name: "Kitale", county: "Rift Valley" },
  { name: "Diani", county: "Kenya South Coast" },
  { name: "Busia", county: "Western Kenya" },
  { name: "Malaba", county: "Kenya–Uganda border" },
  { name: "Kampala", county: "Uganda" },
  { name: "Naivasha", county: "Rift Valley" },
  { name: "Thika", county: "Kiambu County" },
  { name: "Nyeri", county: "Nyeri County" },
  { name: "Meru", county: "Meru County" },
  { name: "Kakamega", county: "Western Kenya" },
];

interface CityPickerDialogProps {
  field: "from" | "to";
  onClose: () => void;
  onSelect: (city: string) => void;
}

export default function CityPickerDialog({ field, onClose, onSelect }: CityPickerDialogProps) {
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

  const normalizedQuery = query.trim().toLowerCase();
  const filteredCities = CITIES.filter(
    (city) =>
      city.name.toLowerCase().includes(normalizedQuery) ||
      city.county.toLowerCase().includes(normalizedQuery),
  );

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
            <p className="mt-1 text-[13px] text-[#64748b]">Kenya and nearby routes</p>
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
            <span className="sr-only">Search cities or regions</span>
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search city or region"
              className="w-full bg-transparent text-[14px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
            />
          </label>
        </div>

        <div className="min-h-0 overflow-y-auto px-2 pb-3" role="listbox" aria-label="Cities">
          {filteredCities.length > 0 ? (
            filteredCities.map((city) => (
              <button
                key={city.name}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => onSelect(city.name)}
                className="flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-3 text-left transition-colors hover:bg-[#f8fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span className="text-[14px] font-bold text-[#1e293b]">{city.name}</span>
                <span className="text-right text-[12px] font-medium text-[#64748b]">{city.county}</span>
              </button>
            ))
          ) : (
            <p className="px-3 py-8 text-center text-[14px] text-[#64748b]">No matching cities</p>
          )}
        </div>
      </section>
    </div>
  );
}