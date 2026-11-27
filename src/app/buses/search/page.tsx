import Link from "next/link";
import AvailableBusCard, {
  type AvailableBusTrip,
} from "@/components/AvailableBusCard";
import DateSelector from "@/components/DateSelector";
import ScrollHeader from "@/components/ScrollHeader";
import { searchTrips } from "@/server/services/bus";
import { todayValue } from "@/lib/format";

export const instant = false;

interface SearchPageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    date?: string;
    fromCityName?: string;
    toCityName?: string;
    onward?: string;
  }>;
}

export default async function BusSearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const from = params.fromCityName?.trim() || params.from?.trim() || "Nairobi";
  const to = params.toCityName?.trim() || params.to?.trim() || "Nakuru";
  const date = params.onward?.trim() || params.date?.trim() || todayValue();

  let trips: AvailableBusTrip[] = [];
  let lookupFailed = false;

  try {
    trips = searchTrips({
      from,
      to,
      date,
      passengers: 1,
    }).trips;
  } catch {
    lookupFailed = true;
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
          <div className="mb-6">
            <DateSelector
              from={from}
              to={to}
              initialDate={date}
              selectedFare={cheapestTrip ? { priceCents: cheapestTrip.priceCents, currency: cheapestTrip.currency } : undefined}
            />
          </div>

          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-[14px] font-bold text-[#334155]">
              {trips.length} bus{trips.length === 1 ? "" : "es"} available
            </p>
            <Link
              href="/"
              className="text-[13px] font-bold text-brand hover:underline"
            >
              Change search
            </Link>
          </div>

          {lookupFailed ? (
            <div className="rounded-2xl border border-line bg-white px-6 py-10 text-center text-[14px] text-muted-txt">
              That search date is not valid. Choose a date within the next 365 days.
            </div>
          ) : trips.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white px-6 py-10 text-center text-[14px] text-muted-txt">
              No buses are available for this route and date.
            </div>
          ) : (
            <div className="space-y-4">
              {trips.map((trip) => (
                <AvailableBusCard
                  key={trip.scheduleId}
                  trip={trip}
                  bookingHref={`/buses/book/${encodeURIComponent(trip.scheduleId)}?date=${encodeURIComponent(trip.travelDate)}`}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
