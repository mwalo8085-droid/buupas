import BusSearchResults from "@/components/BusSearchResults";
import BusSearchSummary from "@/components/BusSearchSummary";
import DateSelector from "@/components/DateSelector";
import ScrollHeader from "@/components/ScrollHeader";
import type { AvailableBusTrip } from "@/components/AvailableBusCard";
import { connection } from "next/server";
import { ApiError } from "@/server/http";
import { searchTrips } from "@/server/services/bus";
import { todayValue } from "@/lib/format";

interface RouteSearchProps {
  params: Promise<{ route: string }>;
  searchParams: Promise<{
    fromCityName?: string;
    toCityName?: string;
    onward?: string;
    return?: string;
    tripType?: string;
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
  const onwardDate = query.onward?.trim() || todayValue();
  const returnDate = query.return?.trim() || undefined;
  const tripType = query.tripType?.trim() || "One way";

  let outboundTrips: AvailableBusTrip[] = [];
  let returnTrips: AvailableBusTrip[] = [];
  let lookupError = "";

  try {
    outboundTrips = (await searchTrips({ from, to, date: onwardDate, passengers: 1 })).trips;
  } catch (error) {
    lookupError =
      error instanceof ApiError && error.status === 400
        ? "That search date is not valid. Choose a date within the next 365 days."
        : "We could not load buses right now. Please try again.";
  }

  if (tripType === "Round trip" && returnDate) {
    try {
      returnTrips = (await searchTrips({ from: to, to: from, date: returnDate, passengers: 1 })).trips;
    } catch {
      // Return lookup failed; continue with outbound only.
    }
  }

  const cheapestTrip = outboundTrips.reduce<AvailableBusTrip | undefined>(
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
            initialDate={onwardDate}
            initialReturnDate={returnDate}
            tripType={tripType}
            selectedFare={cheapestTrip ? { priceCents: cheapestTrip.priceCents, currency: cheapestTrip.currency } : undefined}
          />

          <BusSearchSummary resultCount={outboundTrips.length + (returnTrips?.length ?? 0)} />
          <BusSearchResults
            trips={outboundTrips}
            returnTrips={returnTrips}
            from={from}
            to={to}
            date={onwardDate}
            returnDate={returnDate}
            tripType={tripType}
            errorMessage={lookupError}
          />
        </div>
      </main>
    </>
  );
}
