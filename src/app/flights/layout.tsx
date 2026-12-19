import type { Metadata } from "next";

import { FlightSearchProvider } from "@/components/flight/FlightSearchContext";

export const metadata: Metadata = {
  title: {
    template: "%s | BuuPass Flights",
    default: "Flights | BuuPass",
  },
  // Flights currently show sample data. Remove this line when real inventory goes live.
  robots: { index: false, follow: true },
};

export default function FlightsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <FlightSearchProvider>{children}</FlightSearchProvider>;
}
