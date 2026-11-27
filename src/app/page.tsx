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
import PromoCarousel from "@/components/PromoCarousel";
import Stats from "@/components/Stats";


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
        <Stats />
        <AppDownload />
        <OperatorLinks />
      </main>
      <Footer />
    </>
  );
}
