import type { Metadata } from "next";
import FlightSearchSearchBar from "@/components/flight/FlightSearchSearchBar";
import FlightSearchResults from "@/components/Flights/FlightSearchResults";
import { FlightSearchStateReconciler } from "@/components/flight/FlightSearchStateReconciler";

export const metadata: Metadata = {
  title: "Flight Search Results | BuuPass",
  description: "Find and compare flights for your trip.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function getParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
  fallback = "",
) {
  const value = params[key];
  return typeof value === "string" ? value : fallback;
}

function getNumber(
  params: Record<string, string | string[] | undefined>,
  key: string,
  fallback: number,
) {
  const value = Number(getParam(params, key));
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export default async function FlightSearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  const from = getParam(params, "from");
  const to = getParam(params, "to");
  const departDate = getParam(params, "departDate");
  const returnDate = getParam(params, "returnDate");
  const travellers = getNumber(params, "travellers", 1);
  const children = getNumber(params, "children", 0);
  const infants = getNumber(params, "infants", 0);
  const cabinClass = getParam(params, "cabinClass", "Economy");
  const tripType = returnDate ? ("round-trip" as const) : ("one-way" as const);

  return (
    <>
      <FlightSearchStateReconciler
        from={from}
        to={to}
        departDate={departDate}
        returnDate={returnDate}
        travellers={travellers}
        childCount={children}
        infants={infants}
        cabinClass={cabinClass}
        tripType={tripType}
      />
      <FlightSearchSearchBar variant="results" />
      <div className="bg-gray-50 py-4 sm:py-6 lg:py-8">
        <main className="min-h-screen bg-gray-50">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <FlightSearchResults
              from={from}
              to={to}
              departDate={departDate}
              returnDate={returnDate}
              travellers={travellers}
              cabinClass={cabinClass}
            />
          </div>
        </main>
      </div>
    </>
  );
}
