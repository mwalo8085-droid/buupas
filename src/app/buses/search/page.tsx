import DateSelector from "@/components/DateSelector";
import ScrollHeader from "@/components/ScrollHeader";
import BusSearchResults from "@/components/BusSearchResults";
import { searchTrips } from "@/server/services/bus";
import { clampSearchDate } from "@/lib/format";
import type { AvailableBusTrip } from "@/components/AvailableBusCard";

interface SearchPageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    date?: string;
    fromCityName?: string;
    toCityName?: string;
    onward?: string;
    return?: string;
    tripType?: string;
  }>;
}

export default async function BusSearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;

  const from = params.fromCityName?.trim() || params.from?.trim() || "Nairobi";

  const to = params.toCityName?.trim() || params.to?.trim() || "Nakuru";

  // Move stale or out-of-range dates into the range the API accepts instead of failing the search.
  const onwardDate = clampSearchDate(params.onward?.trim() || params.date?.trim());

  const returnDate = params.return?.trim()
    ? clampSearchDate(params.return, { min: onwardDate })
    : undefined;
  const tripType = params.tripType?.trim() || "One way";

  let outboundTrips: AvailableBusTrip[] = [];
  let returnTrips: AvailableBusTrip[] = [];
  let lookupFailed = false;

  try {
    outboundTrips = (
      await searchTrips({
        from,
        to,
        date: onwardDate,
        passengers: 1,
      })
    ).trips;
  } catch {
    lookupFailed = true;
  }

  if (tripType === "Round trip" && returnDate) {
    try {
      returnTrips = (
        await searchTrips({
          from: to,
          to: from,
          date: returnDate,
          passengers: 1,
        })
      ).trips;
    } catch {
      // Return lookup failed; continue with outbound only.
    }
  }

  const cheapestTrip = outboundTrips.reduce<AvailableBusTrip | undefined>(
    (cheapest, trip) => (!cheapest || trip.priceCents < cheapest.priceCents ? trip : cheapest),
    undefined,
  );

  const cheapestReturnTrip = returnTrips.reduce<AvailableBusTrip | undefined>(
    (cheapest, trip) => (!cheapest || trip.priceCents < cheapest.priceCents ? trip : cheapest),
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
              initialDate={onwardDate}
              initialReturnDate={returnDate}
              tripType={tripType}
              selectedFare={
                cheapestTrip
                  ? {
                      priceCents: cheapestTrip.priceCents,
                      currency: cheapestTrip.currency,
                    }
                  : undefined
              }
            />
          </div>

          {lookupFailed ? (
            <div className="rounded-2xl border border-line bg-white px-6 py-10 text-center text-[14px] text-muted-txt">
              That search date is not valid. Choose a date within the next 365 days.
            </div>
          ) : (
            <BusSearchResults
              trips={outboundTrips}
              returnTrips={returnTrips}
              from={from}
              to={to}
              date={onwardDate}
              returnDate={returnDate}
              tripType={tripType}
            />
          )}
        </div>
      </main>
    </>
  );
}
