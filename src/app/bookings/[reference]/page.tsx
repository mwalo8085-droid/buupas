import type { Metadata } from "next";
import ScrollHeader from "@/components/ScrollHeader";
import BookingPayment from "@/components/BookingPayment";

// A booking page is private to the customer: never index it, and never leak its
// secret link (?t=...) to other sites through the Referer header.
export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

interface BookingPageProps {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
}

export default async function BookingPage({ params, searchParams }: BookingPageProps) {
  const { reference } = await params;
  const { t } = await searchParams;
  const accessToken = (Array.isArray(t) ? t[0] : t)?.trim() || undefined;

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <BookingPayment reference={reference} accessToken={accessToken} />
    </>
  );
}
