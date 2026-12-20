import type { Metadata } from "next";
import HotelsHome from "@/components/HotelsHome";
import ScrollHeader from "@/components/ScrollHeader";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Book Cheap Hotels in Kenya & Pay with M-Pesa | BuuPass Hotels",
  absoluteTitle: true,
  description:
    "Compare and book hotels across Kenya at exclusive BuuPass rates. Pay with M-Pesa, Airtel Money, or card.",
  path: "/hotels/home",
});

export default function HotelsHomePage() {
  return (
    <>
      <ScrollHeader activeProduct="Hotels" />
      <HotelsHome />
    </>
  );
}
