import type { Metadata } from "next";
import HotelSearchResults from "@/components/HotelSearchResults";
import HotelSearchHeader from "@/components/hotels/HotelSearchHeader";

export const metadata: Metadata = {
  title: "Hotel Search Results | BuuPass",
  description: "Find and compare hotels for your stay.",
  robots: { index: false, follow: true },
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

export default async function HotelSearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  const destination = getParam(params, "destination");
  const checkIn = getParam(params, "checkIn");
  const checkOut = getParam(params, "checkOut");
  const rooms = getNumber(params, "rooms", 1);
  const adults = getNumber(params, "adults", 1);
  const children = Number(getParam(params, "children", "0"));

  return (
    <>
      <HotelSearchHeader
        destination={destination}
        checkIn={checkIn}
        checkOut={checkOut}
        rooms={rooms}
        adults={adults}
        childCount={children}
      />
      <div className="bg-gray-50 py-4">
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <HotelSearchResults
          destination={destination}
          checkIn={checkIn}
          checkOut={checkOut}
          rooms={rooms}
          adults={adults}
          childCount={Number.isInteger(children) && children >= 0 ? children : 0}
        />
      </div>
    </main>
    </div>
    </>
  );
}
