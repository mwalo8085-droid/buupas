"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PlaneIcon } from "@/components/icons";
import Header from "@/components/Header";
import ProductNav from "@/components/ProductNav";
import HeroSearchBar from "@/components/flight/HeroSearchBar";
import FlightSearchSearchBar from "@/components/flight/FlightSearchSearchBar";
import styles from "./FlightsHome.module.css";
import { useFlightSearch } from "@/components/flight/FlightSearchContext";

const destinations = [
  { name: "Mombasa", code: "MBA", image: "/images/cities/mombasa.webp" },
  { name: "Kisumu", code: "KIS", image: "/images/cities/kisumu.webp" },
  { name: "Diani", code: "UKA", image: "/images/cities/mombasa.webp" },
  { name: "Eldoret", code: "EDL", image: "/images/cities/kitale.webp" },
  { name: "Amsterdam", code: "AMS", image: "/images/cities/kampala.webp" },
  { name: "London", code: "LHR", image: "/images/cities/kampala.webp" },
  { name: "New York", code: "JFK", image: "/images/cities/kampala.webp" },
  { name: "Rome", code: "FCO", image: "/images/cities/kampala.webp" },
];

const routes = [
  ["Nairobi", "Mombasa", "NBO", "MBA", "about 1 hour", "423 km"],
  ["Mombasa", "Nairobi", "MBA", "NBO", "about 1 hour", "423 km"],
  ["Nairobi", "Kisumu", "NBO", "KIS", "about 50 minutes", "280 km"],
  ["Kisumu", "Nairobi", "KIS", "NBO", "about 50 minutes", "280 km"],
  ["Nairobi", "Eldoret", "NBO", "EDL", "about 50 minutes", "268 km"],
  ["Eldoret", "Nairobi", "EDL", "NBO", "about 50 minutes", "268 km"],
  ["Nairobi", "Kitale", "WIL", "KTL", "about 1 hour 15 minutes", "336 km"],
  ["Nairobi", "Malindi", "NBO", "MYD", "about 1 hour", "412 km"],
  ["Nairobi", "Diani", "NBO", "UKA", "about 1 hour 15 minutes", "442 km"],
  ["Nairobi", "Lamu", "WIL", "LAU", "about 1 hour 30 minutes", "455 km"],
] as const;

const internationalRoutes = [
  ["Nairobi", "Kampala", "NBO", "EBB", "about 1 hour 15 minutes", "522 km"],
  ["Nairobi", "Zanzibar", "NBO", "ZNZ", "about 1 hour 45 minutes", "1,020 km"],
  ["Nairobi", "Dubai", "NBO", "DXB", "about 5 hours", "3,540 km"],
  ["Nairobi", "London", "NBO", "LHR", "about 9 hours", "6,850 km"],
  ["Mombasa", "Zanzibar", "MBA", "ZNZ", "about 1 hour", "730 km"],
  ["Nairobi", "Addis Ababa", "NBO", "ADD", "about 2 hours", "1,170 km"],
  ["Nairobi", "Johannesburg", "NBO", "JNB", "about 4 hours", "2,910 km"],
] as const;

function routeSlug(city: string) {
  return city.toLowerCase().replace(/\s+/g, "-");
}

export default function FlightsHome() {
  const { setTo } = useFlightSearch();
  const [activeRouteTab, setActiveRouteTab] = useState<"domestic" | "international">("domestic");
  const [isSticky, setIsSticky] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateSticky = () => {
      const sentinel = sentinelRef.current;
      if (sentinel) setIsSticky(sentinel.getBoundingClientRect().top < 76);
    };

    updateSticky();
    window.addEventListener("scroll", updateSticky, { passive: true });
    window.addEventListener("resize", updateSticky);

    return () => {
      window.removeEventListener("scroll", updateSticky);
      window.removeEventListener("resize", updateSticky);
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#f8fafc] pb-16 text-[#0f172a] md:pb-0">
      <Header />

      <div className="relative z-10 overflow-visible bg-[#080817] text-white">
        <div className="pointer-events-none absolute right-[7%] top-8 hidden h-[330px] w-[420px] overflow-hidden lg:block">
          <div className="absolute right-5 top-0 h-[330px] w-[330px] rounded-full border-[7px] border-[#8b641c]/70 bg-[#48102f]/70 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.04)]" />
          <div className="absolute right-[75px] top-[45px] h-24 w-24 rounded-full bg-[#c69a35]/60 blur-[1px]" />
          <div className="absolute right-0 top-[210px] h-24 w-[390px] rounded-[50%] bg-[#171026]" />
          <div className="absolute right-[95px] top-[135px] rotate-[-16deg] text-[150px] text-[#aeb6c8] drop-shadow-[0_12px_8px_rgba(0,0,0,0.45)]">
            ✈
          </div>
        </div>
        <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-[112px] sm:pb-32 lg:px-8 lg:pt-[84px] lg:pb-[82px]">
          <p className="text-[12px] font-bold uppercase tracking-[0.24em] text-white/75">
            Why pay more to fly?
          </p>
          <h1 className="mt-4 max-w-[660px] text-[34px] font-black leading-[1.08] tracking-[-0.045em] sm:text-[42px] lg:text-[44px]">
            Book flights across Kenya and beyond at the best fares
          </h1>
        </div>
      </div>

      <div className="relative z-30 mx-auto -mt-[70px] flex max-w-[1180px] justify-center px-4 lg:-mt-[31px]">
        <ProductNav activeProduct="Flights" />
      </div>

      <HeroSearchBar />

      {/* Sentinel at the bottom of the hero search section.
          When it scrolls past the viewport top, the sticky bar appears. */}
      <div ref={sentinelRef} className="h-[1px]" />

      {/* Sticky search bar — appears when scrolling past the hero panel */}
      {isSticky && (
        <div
          className="fixed top-[64px] left-0 right-0 z-[90] px-4 pb-10 lg:px-[120px]"
        >
          <div
            className={`dock-surface relative rounded-2xl bg-white px-4 pb-12 pt-4 shadow-[0_1px_2px_0_rgba(15,23,42,0.04),0_24px_48px_-24px_rgba(15,23,42,0.18)] lg:px-6 lg:pb-12 lg:pt-16`}
          >
            <FlightSearchSearchBar variant="sticky" />
          </div>
        </div>
      )}

      <section className="mx-auto max-w-[1180px] px-5 pb-12 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div className="flex min-h-[170px] flex-col justify-between rounded-2xl bg-[#17172f] p-6 text-white">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#f7b6cc]">
                Travel smarter
              </p>
              <h2 className="mt-2 max-w-[280px] text-2xl font-extrabold tracking-[-0.04em]">
                Get the BuuPass app
              </h2>
              <p className="mt-2 text-xs leading-5 text-white/65">
                Manage every trip from your phone and get updates wherever you go.
              </p>
            </div>
            <img
              src="/images/app/play-market.webp"
              alt="Get it on Google Play"
              className="mt-5 h-9 w-fit object-contain"
            />
          </div>
          {["/images/banners/banner-1.webp", "/images/banners/banner-2.webp"].map(
            (image, index) => (
              <a
                href="#"
                key={image}
                className="group relative min-h-[170px] overflow-hidden rounded-2xl"
              >
                <img
                  src={image}
                  alt={`BuuPass flight offer ${index + 1}`}
                  className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                <span className="absolute bottom-5 left-5 text-white">
                  <b className="block text-lg font-extrabold">
                    {index === 0 ? "Fly more, spend less" : "Your next adventure awaits"}
                  </b>
                  <small className="text-xs font-semibold text-white/80">
                    Explore BuuPass offers
                  </small>
                </span>
              </a>
            )
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 pb-12 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["/images/features/payments.webp", "Flexible payments", "Pay with M-pesa, Airtel, credit cards or bank transfers. We have you fully covered."],
            ["/images/features/support.webp", "Great customer care", "Get excellent customer service available 8:00 AM to 10:00 PM, via phone, chat or email."],
            ["/images/features/convenience.webp", "Best prices", "We are comparing hundreds travel websites to find best price for you."],
          ].map(([image, title, copy]) => (
            <article
              key={title}
              className="flex gap-4 rounded-2xl border border-[#e9edf3] bg-white p-5"
            >
              <img src={image} alt="" className="h-12 w-12 rounded-xl object-cover" />
              <div>
                <h2 className="text-sm font-extrabold">{title}</h2>
                <p className="mt-1 text-xs leading-5 text-[#64748b]">{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 pb-16 lg:px-8">
        <div className="mb-7 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-[-0.04em]">Popular destinations</h2>
            <p className="mt-1 text-sm text-[#64748b]">Save your money with our best offers</p>
          </div>
          <Link href="#routes" className="text-sm font-extrabold text-[#ea0c6a]">
            Explore routes
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {destinations.map((destination) => (
            <button
              key={destination.name}
              type="button"
              onClick={() => setTo(destination.name)}
              className="group relative aspect-[1.18] overflow-hidden rounded-2xl text-left"
            >
              <img
                src={destination.image}
                alt={`Flights to ${destination.name}`}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <span className="absolute bottom-4 left-4 text-white">
                <b className="block text-lg font-extrabold">{destination.name}</b>
                <small className="text-[11px] font-bold text-white/75">
                  {destination.code}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section id="routes" className="bg-white py-16">
        <div className="mx-auto max-w-[1180px] px-5 lg:px-8">
          <div className="max-w-[650px]">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#ea0c6a]">
              Flight routes
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.05em]">
              Book cheap flights in Kenya and across Africa
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#64748b]">
              Compare Kenya Airways, Jambojet, Safarilink, Skyward Express, Airkenya and
              international airlines in one search. Pay with M-Pesa, Airtel Money or card and
              get your e-ticket instantly.
            </p>
          </div>
          <div className="mt-8 flex gap-2 border-b border-[#edf0f4] pb-3">
            <button
              onClick={() => setActiveRouteTab("domestic")}
              className={`rounded-full px-4 py-2 text-[12px] font-extrabold ${activeRouteTab === "domestic" ? "bg-[#fdf2f8] text-[#ea0c6a]" : "text-[#64748b] hover:bg-[#f8fafc]"}`}
            >
              Domestic flights{" "}
              <span className="ml-1 rounded-full bg-[#f1f5f9] px-1.5 py-0.5">10</span>
            </button>
            <button
              onClick={() => setActiveRouteTab("international")}
              className={`rounded-full px-4 py-2 text-[12px] font-extrabold ${activeRouteTab === "international" ? "bg-[#fdf2f8] text-[#ea0c6a]" : "text-[#64748b] hover:bg-[#f8fafc]"}`}
            >
              East Africa &amp; international{" "}
              <span className="ml-1 rounded-full bg-[#f1f5f9] px-1.5 py-0.5">7</span>
            </button>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {(activeRouteTab === "domestic" ? routes : internationalRoutes).map(
              ([fromCity, toCity, fromCode, toCode, duration, distance]) => (
                <Link
                  href={`/flights/${routeSlug(fromCity)}-to-${routeSlug(toCity)}`}
                  key={`${fromCity}-${toCity}`}
                  className="group rounded-2xl border border-[#e9edf3] p-4 transition hover:-translate-y-0.5 hover:border-[#f1a6c4] hover:shadow-[0_12px_24px_-20px_rgba(15,23,42,0.4)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold">{fromCode}</span>
                    <PlaneIcon className="h-4 w-4 text-[#ea0c6a] transition-transform group-hover:translate-x-1" />
                    <span className="text-sm font-extrabold">{toCode}</span>
                  </div>
                  <p className="mt-3 text-[13px] font-extrabold text-[#334155]">
                    {fromCity} to {toCity} flights
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#94a3b8]">
                    {duration} · {distance}
                  </p>
                </Link>
              )
            )}
          </div>
        </div>
      </section>

      <footer className="bg-[#17172f] py-12 text-white">
        <div className="mx-auto grid max-w-[1180px] gap-9 px-5 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <Link href="/" className="text-lg font-extrabold tracking-[-0.05em]">
              BuuPass
            </Link>
            <p className="mt-3 text-xs leading-5 text-white/55">
              Book buses, flights, hotels and tours in Kenya.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              The company
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <a className="block hover:text-white" href="#">About the Company</a>
              <a className="block hover:text-white" href="#">Contact us</a>
              <a className="block hover:text-white" href="#">Terms &amp; Conditions</a>
              <a className="block hover:text-white" href="https://blog.buupass.com/">
                Blog
              </a>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              Popular flights
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <Link className="block hover:text-white" href="/flights/nairobi-to-mombasa">
                Nairobi - Mombasa
              </Link>
              <Link className="block hover:text-white" href="/flights/nairobi-to-kisumu">
                Nairobi - Kisumu
              </Link>
              <Link className="block hover:text-white" href="/flights/nairobi-to-dubai">
                Nairobi - Dubai
              </Link>
              <Link className="block hover:text-white" href="/flights/nairobi-to-london">
                Nairobi - London
              </Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60">
              Our products
            </h2>
            <div className="mt-3 space-y-2 text-xs font-semibold text-white/75">
              <a className="block hover:text-white" href="#">BMS</a>
              <a className="block hover:text-white" href="#">Car hire</a>
              <a className="block hover:text-white" href="#">Parcel</a>
              <a className="block hover:text-white" href="#">Booking APIs</a>
            </div>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 grid h-16 grid-cols-3 border-t border-[#e2e8f0] bg-white px-8 shadow-[0_-8px_24px_-18px_rgba(15,23,42,0.35)] md:hidden"
      >
        {[["Home", "/", "⌂"], ["My Trips", "#", "▣"], ["Profile", "#", "♙"]].map(
          ([label, href, icon], index) => (
            <a
              key={label}
              href={href}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${index === 0 ? "text-[#cf2264]" : "text-[#64748b]"}`}
            >
              <span className="text-xl leading-5">{icon}</span>
              <span>{label}</span>
            </a>
          )
        )}
      </nav>
    </main>
  );
}

