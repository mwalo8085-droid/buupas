import type { Metadata } from "next";
import HotelsHome from "@/components/HotelsHome";
import ScrollHeader from "@/components/ScrollHeader";

export const metadata: Metadata = {
  title: {
    absolute: "Book Cheap Hotels in Kenya & Pay with M-Pesa | BuuPass Hotels",
  },
  description:
    "Compare and book hotels across Kenya at exclusive BuuPass rates. Pay with M-Pesa, Airtel Money, or card.",
};

export default function HotelsHomePage() {
  return (
    <>
      <ScrollHeader activeProduct="Hotels" />
      <HotelsHome />
    </>
  );
}
