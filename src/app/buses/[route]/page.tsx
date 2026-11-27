import BusSearchResults from "@/components/BusSearchResults";
import BusSearchSummary from "@/components/BusSearchSummary";
import DateSelector from "@/components/DateSelector";
import ScrollHeader from "@/components/ScrollHeader";
import type { AvailableBusTrip } from "@/components/AvailableBusCard";
import { connection } from "next/server";
import { ApiError } from "@/server/http";
import { searchTrips } from "@/server/services/bus";
import { todayValue } from "@/lib/format";

export const instant = false;

interface RouteSearchProps {
  params: Promise<{ route: string }>;
  searchParams: Promise<{
    fromCityName?: string;
    toCityName?: string;
    onward?: string;
  }>;
}

export default async function PublicBusSearchPage({
  params,
  searchParams,
}: RouteSearchProps) {
  // The inventory is backed by SQLite and can change when seats are held or
  // released. Keep this route request-time rendered so every search reads the
  // current backend state instead of a prerendered result.
  await connection();

  const routeParams = await params;
  const query = await searchParams;
  const routeParts = routeParams.route.split("-to-");

  const routeFrom = routeParts[0] ? decodeURIComponent(routeParts[0]) : "Nairobi";
  const routeTo = routeParts[1] ? decodeURIComponent(routeParts[1]) : "Nakuru";
  const from = query.fromCityName?.trim() || routeFrom;
  const to = query.toCityName?.trim() || routeTo;
  const date = query.onward?.trim() || todayValue();

  let trips: AvailableBusTrip[] = [];
  let lookupError = "";

  try {
    trips = searchTrips({ from, to, date, passengers: 1 }).trips;
  } catch (error) {
    lookupError =
      error instanceof ApiError && error.status === 400
        ? "That search date is not valid. Choose a date within the next 365 days."
        : "We could not load buses right now. Please try again.";
  }
  const cheapestTrip = trips.reduce<AvailableBusTrip | undefined>(
    (cheapest, trip) => !cheapest || trip.priceCents < cheapest.priceCents ? trip : cheapest,
    undefined,
  );

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-0">
        <div className="bp-container">
          <DateSelector
            from={from}
            to={to}
            initialDate={date}
            selectedFare={cheapestTrip ? { priceCents: cheapestTrip.priceCents, currency: cheapestTrip.currency } : undefined}
          />

          <BusSearchSummary resultCount={trips.length} />
          <BusSearchResults trips={trips} errorMessage={lookupError} />
        </div>
      </main>
    </>
  );
}
