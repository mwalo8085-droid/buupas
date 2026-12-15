import type { Metadata } from "next";

import { FlightSearchProvider } from "@/components/flight/FlightSearchContext";

export const metadata: Metadata = {
  title: {
    template: "%s | BuuPass Flights",
    default: "Flights | BuuPass",
  },
};

export default function FlightsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <FlightSearchProvider>{children}</FlightSearchProvider>;
}
