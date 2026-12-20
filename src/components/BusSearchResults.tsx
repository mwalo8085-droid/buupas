
"use client";

import { useMemo, useState } from "react";
import AvailableBusCard, {
  type AvailableBusTrip,
} from "@/components/AvailableBusCard";
import { todayValue } from "@/lib/format";
import Pagemainheader from "./Pagemainheader";

interface BusSearchResultsProps {
  trips: AvailableBusTrip[];
  returnTrips?: AvailableBusTrip[];
  from?: string;
  to?: string;
  date?: string;
  returnDate?: string;
  tripType?: string;
  errorMessage?: string | null;
}

type DeparturePeriod = "morning" | "afternoon" | "evening";
type SortOption = "recommended" | "price" | "departure" | "duration";

function getDeparturePeriod(value: string): DeparturePeriod {
  const hour = new Date(value).getHours();

  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function formatTravelDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  return new Intl.DateTimeFormat("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export default function BusSearchResults({
  trips,
  returnTrips = [],
  from,
  to,
  date = todayValue(),
  returnDate,
  tripType = "One way",
  errorMessage,
}: BusSearchResultsProps) {
  const [selectedOperators, setSelectedOperators] = useState<string[]>([]);
  const [selectedPeriods, setSelectedPeriods] = useState<DeparturePeriod[]>([]);
  const [busClass, setBusClass] = useState<"all" | "vip" | "normal">("all");
  const [sort, setSort] = useState<SortOption>("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const operators = useMemo(
    () => [...new Set(trips.map((trip) => trip.operator.name))].sort(),
    [trips],
  );

  const filteredTrips = useMemo(() => {
    const result = trips.filter((trip) => {
      const operatorMatches =
        selectedOperators.length === 0 ||
        selectedOperators.includes(trip.operator.name);

      const periodMatches =
        selectedPeriods.length === 0 ||
        selectedPeriods.includes(getDeparturePeriod(trip.departureAt));

      const className = trip.busClass.toLowerCase();

      const classMatches =
        busClass === "all" ||
        (busClass === "vip" && className.includes("vip")) ||
        (busClass === "normal" && !className.includes("vip"));

      return operatorMatches && periodMatches && classMatches;
    });

    return result.sort((a, b) => {
      switch (sort) {
        case "price":
          return a.priceCents - b.priceCents;
        case "departure":
          return new Date(a.departureAt).getTime() -
            new Date(b.departureAt).getTime();
        case "duration":
          return a.durationMin - b.durationMin;
        default:
          return a.priceCents - b.priceCents;
      }
    });
  }, [trips, selectedOperators, selectedPeriods, busClass, sort]);

  const filteredReturnTrips = useMemo(() => {
    if (!returnTrips.length) return [];
    const result = returnTrips.filter((trip) => {
      const operatorMatches =
        selectedOperators.length === 0 ||
        selectedOperators.includes(trip.operator.name);

      const periodMatches =
        selectedPeriods.length === 0 ||
        selectedPeriods.includes(getDeparturePeriod(trip.departureAt));

      const className = trip.busClass.toLowerCase();

      const classMatches =
        busClass === "all" ||
        (busClass === "vip" && className.includes("vip")) ||
        (busClass === "normal" && !className.includes("vip"));

      return operatorMatches && periodMatches && classMatches;
    });

    return result.sort((a, b) => {
      switch (sort) {
        case "price":
          return a.priceCents - b.priceCents;
        case "departure":
          return new Date(a.departureAt).getTime() -
            new Date(b.departureAt).getTime();
        case "duration":
          return a.durationMin - b.durationMin;
        default:
          return a.priceCents - b.priceCents;
      }
    });
  }, [returnTrips, selectedOperators, selectedPeriods, busClass, sort]);

  function toggleOperator(operator: string) {
    setSelectedOperators((current) =>
      current.includes(operator)
        ? current.filter((item) => item !== operator)
        : [...current, operator],
    );
  }

  function togglePeriod(period: DeparturePeriod) {
    setSelectedPeriods((current) =>
      current.includes(period)
        ? current.filter((item) => item !== period)
        : [...current, period],
    );
  }

  function clearFilters() {
    setSelectedOperators([]);
    setSelectedPeriods([]);
    setBusClass("all");
  }

  const hasActiveFilters =
    selectedOperators.length > 0 ||
    selectedPeriods.length > 0 ||
    busClass !== "all";

  const isRoundTrip = tripType === "Round trip" && returnDate && returnTrips.length > 0;

  const filters = (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-extrabold text-[#172033]">
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-[12px] font-bold text-brand hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <section>
        <h3 className="mb-3 text-[13px] font-extrabold text-[#172033]">
          Bus operators
        </h3>
        <div className="space-y-3">
          {operators.map((operator) => (
            <label
              key={operator}
              className="flex cursor-pointer items-center gap-3 text-[13px] text-[#475569]"
            >
              <input
                type="checkbox"
                checked={selectedOperators.includes(operator)}
                onChange={() => toggleOperator(operator)}
                className="h-4 w-4 accent-[#cf2264]"
              />
              <span>{operator}</span>
            </label>
          ))}
          {operators.length === 0 && (
            <p className="text-[12px] text-[#94a3b8]">
              No operators available
            </p>
          )}
        </div>
      </section>

      <div className="border-t border-[#edf0f4]" />

      <section>
        <h3 className="mb-3 text-[13px] font-extrabold text-[#172033]">
          Departure time
        </h3>
        <div className="space-y-3">
          {([
            ["morning", "Morning", "12:00 AM – 11:59 AM"],
            ["afternoon", "Afternoon", "12:00 PM – 4:59 PM"],
            ["evening", "Evening", "5:00 PM onwards"],
          ] as const).map(([period, label, description]) => (
            <label
              key={period}
              className="flex cursor-pointer items-start gap-3 text-[13px]"
            >
              <input
                type="checkbox"
                checked={selectedPeriods.includes(period)}
                onChange={() => togglePeriod(period)}
                className="mt-0.5 h-4 w-4 accent-[#cf2264]"
              />
              <span>
                <span className="block font-semibold text-[#334155]">
                  {label}
                </span>
                <span className="text-[11px] text-[#94a3b8]">
                  {description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <div className="border-t border-[#edf0f4]" />

      <section>
        <h3 className="mb-3 text-[13px] font-extrabold text-[#172033]">
          Seat type
        </h3>
        <div className="space-y-3">
          {([
            ["all", "All seat types"],
            ["normal", "Normal"],
            ["vip", "VIP"],
          ] as const).map(([value, label]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 text-[13px] text-[#475569]"
            >
              <input
                type="radio"
                name="busClass"
                checked={busClass === value}
                onChange={() => setBusClass(value)}
                className="h-4 w-4 accent-[#cf2264]"
              />
              {label}
            </label>
          ))}
        </div>
      </section>
    </div>
  );

  const totalCount = filteredTrips.length + filteredReturnTrips.length;

  return (
    <>
      <Pagemainheader />
    
    <div>
      <div className="mb-5 flex items-start justify-between gap-4">
        <h1 className="mt-1 text-[23px] font-extrabold tracking-tight text-[#172033] sm:text-[28px]">
          Bus tickets from {from} <span className="text-brand">to</span> {to}
          {isRoundTrip && <span className="ml-2 text-[13px] font-semibold text-[#64748b]">Round trip</span>}
        </h1>
        <p className="mt-1 text-[13px] text-[#64748b]">
          {formatTravelDate(date)} · {tripType} · Buses from {from}
          {isRoundTrip && returnDate && (
            <span className="ml-2 text-[#64748b]">· Return {formatTravelDate(returnDate)}</span>
          )}
        </p>
        <span className="inline-flex h-[34px] shrink-0 items-center rounded-full border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#334155]">
          {totalCount} buses found
        </span>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-[#334155] lg:hidden"
          >
            {filtersOpen ? "Hide filters" : "Filters"}
          </button>

          <label className="flex items-center gap-2 text-[12px] font-semibold text-[#64748b]">
            Sort:
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
              className="rounded-lg border border-[#e2e8f0] bg-white px-2 py-2 text-[12px] font-bold text-[#172033] outline-none focus:border-brand"
            >
              <option value="recommended">Recommended</option>
              <option value="price">Lowest price</option>
              <option value="departure">Earliest departure</option>
              <option value="duration">Shortest journey</option>
            </select>
          </label>
        </div>
      </div>

      {filtersOpen && (
        <div className="mb-4 rounded-xl border border-[#e2e8f0] bg-white p-5 lg:hidden">
          {filters}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[235px_minmax(0,1fr)]">
        <aside className="sticky top-24 hidden rounded-xl border border-[#e2e8f0] bg-white p-5 lg:block">
          {filters}
        </aside>

        <div className="min-w-0 space-y-4">
          <section className="space-y-4">
            <h2 className="text-[15px] font-extrabold text-[#172033]">
              Outbound · {formatTravelDate(date)}
            </h2>
            {filteredTrips.length > 0 ? (
              filteredTrips.map((trip) => (
                <AvailableBusCard
                  key={trip.scheduleId}
                  trip={trip}
                  bookingHref={`/buses/book/${encodeURIComponent(trip.scheduleId)}?date=${encodeURIComponent(trip.travelDate)}`}
                />
              ))
            ) : (
              <div className="rounded-xl border border-[#e2e8f0] bg-white px-6 py-12 text-center">
                <div className="text-3xl">🚌</div>
                <h2 className="mt-3 text-[16px] font-extrabold text-[#172033]">
                  No outbound buses found
                </h2>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  {hasActiveFilters
                    ? "Try changing or clearing your filters."
                    : "There are no buses available for this route and date."}
                </p>
              </div>
            )}
          </section>

          {isRoundTrip && (
            <section className="space-y-4">
              <h2 className="text-[15px] font-extrabold text-[#172033]">
                Return · {formatTravelDate(returnDate)}
              </h2>
              {filteredReturnTrips.length > 0 ? (
                filteredReturnTrips.map((trip) => (
                  <AvailableBusCard
                    key={trip.scheduleId}
                    trip={trip}
                    bookingHref={`/buses/book/${encodeURIComponent(trip.scheduleId)}?date=${encodeURIComponent(trip.travelDate)}`}
                  />
                ))
              ) : (
                <div className="rounded-xl border border-[#e2e8f0] bg-white px-6 py-12 text-center">
                  <div className="text-3xl">🚌</div>
                  <h2 className="mt-3 text-[16px] font-extrabold text-[#172033]">
                    No return buses found
                  </h2>
                  <p className="mt-1 text-[13px] text-[#64748b]">
                    There are no buses available for the return date.
                  </p>
                </div>
              )}
            </section>
          )}

          {!isRoundTrip && filteredTrips.length === 0 && (
            <div className="rounded-xl border border-[#e2e8f0] bg-white px-6 py-12 text-center">
              <div className="text-3xl">🚌</div>
              <h2 className="mt-3 text-[16px] font-extrabold text-[#172033]">
                No buses found
              </h2>
              <p className="mt-1 text-[13px] text-[#64748b]">
                {hasActiveFilters
                  ? "Try changing or clearing your filters."
                  : "There are no buses available for this route and date."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg bg-brand px-5 py-2.5 text-[13px] font-bold text-white hover:bg-brand-dark"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
}
