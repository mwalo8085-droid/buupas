"use client";

import { useEffect, useState } from "react";

const SLIDES = [
  {
    src: "/images/banners/banner-3.webp",
    href: "#",
    alt: "Upgraded for a smoother journey — #EverythingTravel",
  },
  {
    src: "/images/banners/banner-1.webp",
    href: "https://play.google.com/store/apps/details?id=io.andronicus.buupass&hl=en",
    alt: "Download the BuuPass app",
  },
  {
    src: "/images/banners/banner-2.webp",
    href: "#",
    alt: "BuuPass promotions",
  },
];

export default function PromoCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 6000);
    return () => clearInterval(id);
  }, []);

  const slide = SLIDES[index];

  return (
    <section aria-label="Offers" className="mx-auto mt-4 w-full max-w-[1200px] px-4 sm:px-0">
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Promotional banners"
        className="relative h-[140px] overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#f8ecf1,#f7efe6)] sm:h-[236px]"
      >
        <a
          key={slide.src}
          href={slide.href}
          aria-label="Promotional banner"
          className="promo-slide block h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.src}
            alt={slide.alt}
            width={1905}
            height={375}
            className="h-full w-full object-contain"
          />
        </a>
      </div>
    </section>
  );
}
