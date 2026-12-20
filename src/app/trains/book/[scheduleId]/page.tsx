import TrainBooking from "@/components/TrainBooking";
import TrainHeader from "@/components/TrainHeader";
import { todayValue } from "@/lib/format";

interface TrainBookingPageProps {
  params: Promise<{ scheduleId: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function TrainBookingPage({ params, searchParams }: TrainBookingPageProps) {
  const { scheduleId } = await params;
  const { date } = await searchParams;

  return (
    <>
      <TrainHeader />
      <TrainBooking scheduleId={scheduleId} travelDate={date?.trim() || todayValue()} />
    </>
  );
}
