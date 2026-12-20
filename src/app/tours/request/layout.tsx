import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/metadata";

// A request form, not a landing page: keep it out of search results.
export const metadata = pageMetadata({
  title: "Request a Kenya tour",
  description: "Send a tour request to the BuuPass team.",
  path: "/tours/request",
  noindex: true,
});

export default function ToursRequestLayout({ children }: { children: ReactNode }) {
  return children;
}
