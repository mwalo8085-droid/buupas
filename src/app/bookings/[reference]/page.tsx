import ScrollHeader from "@/components/ScrollHeader";
import BookingPayment from "@/components/BookingPayment";

export const instant = false;

interface BookingPageProps {
  params: Promise<{ reference: string }>;
}

export default async function BookingPage({ params }: BookingPageProps) {
  const { reference } = await params;

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <BookingPayment reference={reference} />
    </>
  );
}
