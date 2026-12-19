import type { Metadata } from "next";

// Seat selection and passenger details: a step in a purchase, not a landing page.
export const metadata: Metadata = {
  title: "Choose your seat",
  robots: { index: false, follow: false },
};

export default function BusBookLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
