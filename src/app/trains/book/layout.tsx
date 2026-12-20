import type { Metadata } from "next";

// Seat selection and passenger details: a step in a purchase, not a landing page.
export const metadata: Metadata = {
  title: "Choose your train seat",
  robots: { index: false, follow: false },
};

export default function TrainBookLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
