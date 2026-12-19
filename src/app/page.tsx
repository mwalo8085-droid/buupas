import type { Metadata } from "next";
import AppDownload from "@/components/AppDownload";
import BusesBookingDock from "@/components/BusesBookingDock";
import Destinations from "@/components/Destinations";
import Features from "@/components/Features";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import ScrollHeader from "@/components/ScrollHeader";
import Hero from "@/components/Hero";
import OperatorLinks from "@/components/OperatorLinks";
import Partners from "@/components/Partners";
import PopularRoutes from "@/components/PopularRoutes";
import PromoCarousel from "@/components/PromoCarousel";
import Stats from "@/components/Stats";
import { SITE_URL } from "@/lib/site";

// Regenerated at most once an hour so the route and operator links stay current
// while the page itself is served as fast static HTML.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: "Book Bus Tickets Online in Kenya | Compare Bus Companies | BuuPass" },
  description:
    "Book bus tickets online across Kenya and East Africa. Compare bus companies and fares for Nairobi, Mombasa, Kisumu and more, pick your seat in minutes. No account needed.",
  alternates: { canonical: SITE_URL },
};

export default function Home() {
  return (
    <>
      <Header />
      <ScrollHeader />
      <main>
        <Hero />
        
        <BusesBookingDock />
        <PromoCarousel />
        <Features />
        <Partners />
        <Destinations />
        <PopularRoutes />
        <Stats />
        <AppDownload />
        <OperatorLinks />
      </main>
      <Footer />
    </>
  );
}
