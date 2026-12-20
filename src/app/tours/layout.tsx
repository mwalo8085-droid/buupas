import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Kenya Tours & Holiday Packages – Plan Your Trip",
  description:
    "Browse tailor-made Kenya tours and holiday packages, from beach escapes in Diani to safaris, and send a request to plan your trip with BuuPass.",
  path: "/tours",
});

export default function ToursLayout({ children }: { children: ReactNode }) {
  return children;
}
