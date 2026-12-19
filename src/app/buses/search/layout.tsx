import type { Metadata } from "next";

// Parameterised search results. The clean /buses/<from>-to-<to> pages are the indexable ones.
export const metadata: Metadata = {
  title: "Bus search results",
  robots: { index: false, follow: true },
};

export default function BusSearchLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
