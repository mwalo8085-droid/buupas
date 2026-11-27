import AvailableBusCard, {
  type AvailableBusTrip,
} from "@/components/AvailableBusCard";

interface BusSearchResultsProps {
  trips: AvailableBusTrip[];
  errorMessage?: string;
}

function SearchMessage({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-6 py-10 text-center text-[14px] text-muted-txt">
      {message}
    </div>
  );
}

export default function BusSearchResults({
  trips,
  errorMessage,
}: BusSearchResultsProps) {
  if (errorMessage) {
    return <SearchMessage message={errorMessage} />;
  }

  if (trips.length === 0) {
    return <SearchMessage message="No buses are available for this route and date." />;
  }

  return (
    <div className="space-y-4">
      {trips.map((trip) => (
        <AvailableBusCard
          key={trip.scheduleId}
          trip={trip}
          bookingHref={`/buses/book/${encodeURIComponent(trip.scheduleId)}?date=${encodeURIComponent(trip.travelDate)}`}
        />
      ))}
    </div>
  );
}
