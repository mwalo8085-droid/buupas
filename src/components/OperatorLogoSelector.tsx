"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon, XIcon } from "@/components/icons";

type LogoEntry = {
  file: string;
  brand?: string;
};

/**
 * Available partner logo files under public/images/partners/.
 * Confirmed brand names come from Partners.tsx. Assets without a confirmed
 * brand mapping display their filename instead.
 */
const LOGOS: LogoEntry[] = [
  { file: "easycoach", brand: "Easy Coach" },
  { file: "greenline", brand: "Greenline" },
  { file: "abuya", brand: "Abuya" },
  { file: "teamswat", brand: "Team Swat" },
  { file: "baretum", brand: "Baretum" },
  { file: "abandu", brand: "Abandu" },
  { file: "fillers", brand: "Fillers" },
  { file: "pride", brand: "Pride" },
  { file: "ambasaliner", brand: "Ambasaliner" },
  { file: "janamexpress", brand: "Janam Express" },
  { file: "bluenile", brand: "Bluenile" },
  { file: "taran", brand: "2NK Shuttle" },
  { file: "climax", brand: "Climax" },
  { file: "soores", brand: "Soores" },
  { file: "mombasaways", brand: "Mombasa Ways" },
  { file: "2nk", brand: "2NK Shuttle" },
  { file: "classic", brand: "Classic Shuttle" },
  { file: "moyaleraha", brand: "Pride Shuttle" },
  { file: "decent_travel", brand: "Decent Travel" },
  { file: "uwezo", brand: "Uwezo" },
  { file: "jaberr_classic", brand: "Jaberr Classic" },
  { file: "smartcoach", brand: "Smartcoach" },
  { file: "promise", brand: "Promise" },
  { file: "tcb", brand: "TCB" },
  { file: "coolcars", brand: "Cool Cars" },
  { file: "tawakal", brand: "Tawakal" },
  { file: "winover", brand: "Winover" },
  { file: "impala", brand: "Impala" },
  { file: "periska", brand: "Periska" },
  { file: "marangu", brand: "Marangu" },
  { file: "mashpoa", brand: "Mash Poa" },
  { file: "transline", brand: "Transline" },
  { file: "darexpress", brand: "Dare Express" },
  { file: "prestige", brand: "Prestige" },
  { file: "praxigon", brand: "Praxigon" },
  { file: "lodwar", brand: "Lodwar" },
  { file: "prince", brand: "Prince" },
  { file: "sunton", brand: "Sunton" },
  { file: "royaleagle", brand: "Royal Eagle" },
  { file: "lolwe" },
];

interface OperatorLogoSelectorProps {
  value: string | null;
  onChange: (value: string | null) => void;
}

export default function OperatorLogoSelector({ value, onChange }: OperatorLogoSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredLogos = useMemo(
    () =>
      LOGOS.filter((logo) => {
        const name = (logo.brand ?? logo.file).toLowerCase();
        const file = logo.file.toLowerCase();
        return name.includes(normalizedQuery) || file.includes(normalizedQuery);
      }),
    [normalizedQuery],
  );

  const logoPath = (file: string) => `/images/partners/${file}.webp`;

  const handleSelect = useCallback(
    (file: string | null) => {
      onChange(file);
      setOpen(false);
      setQuery("");
    },
    [onChange],
  );

  const handleImageError = useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.style.display = "none";
  }, []);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264] cursor-pointer"
      >
        {value ? (
          <div className="flex items-center gap-2">
            <img
              src={logoPath(value)}
              alt=""
              className="h-8 w-8 rounded-lg object-cover"
              onError={handleImageError}
            />
            <span>{value}</span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onChange(null);
              }}
              className="ml-auto text-[10px] text-[#cf2264] hover:underline"
              aria-label="Clear logo"
            >
              Clear
            </button>
          </div>
        ) : (
          <span>No logo</span>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="logo-selector-title"
            className="flex max-h-[min(680px,85vh)] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-[#dbe2ea] bg-white shadow-[0_24px_70px_-24px_rgba(15,23,42,0.5)]"
          >
            <header className="flex items-start justify-between border-b border-[#e8edf3] px-5 py-4">
              <div>
                <h2 id="logo-selector-title" className="text-[18px] font-extrabold text-[#0f172a]">
                  Select operator logo
                </h2>
                <p className="mt-1 text-[13px] text-[#64748b]">Choose from available partner logos.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close logo selector"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </header>

            <div className="p-4 pb-2">
              <label
                className="flex h-11 items-center gap-2.5 rounded-lg border border-[#dbe2ea] px-3 text-[#64748b] focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15"
              >
                <SearchIcon className="h-4 w-4 shrink-0" />
                <span className="sr-only">Search logos</span>
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search logo or brand name"
                  className="w-full bg-transparent text-[14px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
                />
              </label>
            </div>

            <div
              className="min-h-0 overflow-y-auto px-2 pb-3"
              role="listbox"
              aria-label="Logos"
            >
              <button
                type="button"
                role="option"
                aria-selected={value === null}
                onClick={() => handleSelect(null)}
                className={`flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-3 text-left transition-colors hover:bg-[#f8fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand border border-transparent ${value === null ? "bg-[#fce7f3] text-[#be185d]" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fce7f3] text-[11px] font-extrabold text-[#be185d]">
                    N
                  </span>
                  <span className="text-[14px] font-bold text-[#1e293b]">No logo</span>
                </div>
                {value === null && <span className="text-[12px] font-semibold text-[#cf2264]">Selected</span>}
              </button>

              {filteredLogos.length > 0 ? (
                filteredLogos.map((logo) => {
                  const path = logoPath(logo.file);
                  const isSelected = value === logo.file;
                  return (
                    <button
                      key={logo.file}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(logo.file)}
                      className={`flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-3 text-left transition-colors hover:bg-[#f8fafc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand border border-transparent ${isSelected ? "bg-[#fce7f3] text-[#be185d]" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={path}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover"
                          onError={handleImageError}
                        />
                        <div>
                          <span className="text-[14px] font-bold text-[#1e293b]">
                            {logo.brand ?? logo.file}
                          </span>
                          <span className="text-[11px] text-[#64748b]">{logo.file}.webp</span>
                        </div>
                      </div>
                      {isSelected && <span className="text-[12px] font-semibold text-[#cf2264]">Selected</span>}
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-8 text-center text-[14px] text-[#64748b]">No matching logos</p>
              )}
            </div>
          </section>
        </div>
      )}
      </>
    );
}
