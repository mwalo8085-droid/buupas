import ScrollHeader from "@/components/ScrollHeader";
import BusBooking from "@/components/BusBooking";
import { todayValue } from "@/lib/format";

interface BusBookingPageProps {
  params: Promise<{ scheduleId: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function BusBookingPage({ params, searchParams }: BusBookingPageProps) {
  const { scheduleId } = await params;
  const { date } = await searchParams;

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <BusBooking scheduleId={scheduleId} travelDate={date?.trim() || todayValue()} />
    </>
  );
}
