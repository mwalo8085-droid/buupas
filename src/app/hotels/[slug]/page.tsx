import ScrollHeader from "@/components/ScrollHeader";
import HotelDetailView from "@/components/HotelDetailView";

interface HotelPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    rooms?: string;
    adults?: string;
    children?: string;
  }>;
}

function wholeNumber(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

function dateValue(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return value;
}

export default async function HotelPage({ params, searchParams }: HotelPageProps) {
  const { slug } = await params;
  const query = await searchParams;

  return (
    <>
      <ScrollHeader activeProduct="Hotels" />
      <HotelDetailView
        slug={slug}
        checkIn={dateValue(query.checkIn)}
        checkOut={dateValue(query.checkOut)}
        rooms={wholeNumber(query.rooms, 1, 1, 5)}
        adults={wholeNumber(query.adults, 1, 1, 10)}
        childGuests={wholeNumber(query.children, 0, 0, 10)}
      />
    </>
  );
}
