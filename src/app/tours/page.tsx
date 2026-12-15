"use client";

import Link from "next/link";
import React from "react";
import "./tours.css";

const PACKAGES = [
  {
    slug: "diani-beach-escape",
    title: "Diani Beach Escape",
    route: "Nairobi → Mombasa → Diani",
    days: "3 days · 2 nights",
    tag: "Includes SGR",
    chips: ["SGR tickets", "Beach resort", "Breakfast"],
    price: "$390",
    priceUnit: "pps",
    image:
      "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/9a1d853801d94e88918bdef834701139/480.webp",
    alt: "Diani Beach and the turquoise Indian Ocean",
  },
  {
    slug: "lamu-island-getaway",
    title: "Lamu Island Getaway",
    route: "Nairobi → Manda → Lamu",
    days: "4 days · 3 nights",
    tag: "UNESCO Old Town",
    chips: ["Return flights", "Dhow sailing", "Breakfast"],
    price: "$465",
    priceUnit: "pps",
    image:
      "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/9a5e1e606e4340c9922a31d1987c8a89/480.webp",
    alt: "Two dhows sailing off Lamu at golden hour",
  },
  {
    slug: "masai-mara-classic-safari",
    title: "Masai Mara Classic Safari",
    route: "Nairobi → Masai Mara",
    days: "3 days · 2 nights",
    tag: "Best seller",
    chips: ["Park fees", "Full board", "4x4 jeep"],
    price: "$340",
    priceUnit: "pps",
    image:
      "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/e86c036bf0494719912c27ce144ceed8/480.webp",
    alt: "A safari vehicle parked under an acacia tree on the Maasai Mara savanna",
  },
  {
    slug: "samburu-wildlife-safari",
    title: "Samburu Wildlife Safari",
    route: "Nairobi → Nanyuki → Samburu",
    days: "3 days · 2 nights",
    tag: null,
    chips: ["Park fees", "Full board", "4x4 jeep"],
    price: "$310",
    priceUnit: "pps",
    image:
      "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/a8f07f4c356f4a4a81e3dfe6633f9850/480.webp",
    alt: "Grevy's zebras in Samburu National Reserve",
  },
];

const FILTERS = ["All packages", "Safari", "Beach", "City"];

const HERO_BG =
  "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/99e0747af2dd4a4b9c12bab772357f84/1600.webp";
const AVATAR =
  "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/247c0d6d20bf4406b6a6505959a0462b/original.webp";
const CTA_BG =
  "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/tours/images/704813829e9d43a09df50f4b45f319f6/1600.webp";

const ICONS: Record<string, string> = {
  bus: '<path d="M8 26h32M8 15h32M15 35v4M33 35v4" /><circle cx="15.5" cy="30.5" r="1.2" /><circle cx="32.5" cy="30.5" r="1.2" />',
  hotel: '<path d="M10 39V11a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v28M28 21h8a2 2 0 0 1 2 2v16M6 39h36M16 16h7M16 23h7M16 30h7M33 28v4" />',
  flight: '<path fill="#000" fill-opacity="0.22" d="M41 9c-2.5-1.4-5.6-.4-8 1.7l-6.3 5.6L12 13l-3.5 3 12 6-6.5 6.3-5.5-1-2.5 2.5 7.5 3.7 3.7 7.5 2.5-2.5-1-5.5L25 26.5l6 12 3-3.5-3.3-14.7 5.6-6.3C38.4 11.6 42 9.6 41 9z" />',
  train: '<path d="M11 23h26M17 34l-4 6M31 34l4 6M20 8V5h8v3" /><circle cx="17.5" cy="28.5" r="1.2" /><circle cx="30.5" cy="28.5" r="1.2" />',
  tour: '<path d="M6 38l10-16 10 16M20.5 29.2L30 13l12 25M4 38h40" /><circle cx="12" cy="12" r="3" />',
};

function ProductIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

export default function Tours() {
  const [adults, setAdults] = React.useState(2);
  const [children, setChildren] = React.useState(0);
  const [days, setDays] = React.useState(5);
  const [arrival, setArrival] = React.useState<string>("");

  const minDate = new Date().toISOString().split("T")[0];

  return (
    <div className="tours">
      <section className="t-hero relative isolate overflow-hidden text-white bg-[#161a40]">
        <img
          src={HERO_BG}
          alt=""
          className="t-hero__bg absolute inset-0 -z-10 w-full h-full object-cover"
          sizes="100vw"
          fetchPriority="high"
        />
        <div className="t-hero__shade absolute inset-0 -z-10" aria-hidden="true" />
        <div className="t-hero__inner relative z-10 flex items-center justify-between">
          <div className="t-hero__lead flex-1 flex flex-col min-w-0">
            <p className="t-hero__eyebrow text-[12px] font-semibold tracking-wider text-white/72 uppercase">
              Tailor-made Kenya tours
            </p>
            <h1 className="t-hero__title text-[clamp(30px,3.2vw,46px)] font-extrabold tracking-tight text-white">
              Plan your Kenya trip with local experts
            </h1>
            <ul className="t-hero__perks mt-10 flex flex-wrap">
              {["Free proposal in 24 hours", "Local Kenya experts", "No hidden fees"].map(
                (perk, i) => (
                  <li key={i} className="inline-flex items-center gap-6 px-[13px] py-[7px] rounded-full border border-white/22 bg-white/8 whitespace-nowrap text-xs font-semibold text-white">
                    <span className="text-[11px] text-[#f5a3c4]">✓</span>{perk}
                  </li>
                )
              )}
            </ul>
            <div className="t-hero__pay mt-6 flex flex-wrap items-center text-white/80 text-sm font-medium">
              <span className="flex items-center gap-2">
                <span className="text-green-500">🔒</span> Pay securely with
              </span>
              <span className="t-hero__logos inline-flex items-center gap-12 px-12 py-[6px] rounded-full bg-white">
                {["M-Pesa", "Airtel Money", "Mastercard", "Visa"].map((brand) => (
                  <img
                    key={brand}
                    src={`https://buupassstatic.blob.core.windows.net/marketplace/assets/brands/${brand === "M-Pesa" ? "mpesa" : brand === "Airtel Money" ? "airtel" : "paystack-" + (brand === "Mastercard" ? "mastercard" : "visa")}.webp`}
                    alt={brand}
                    height="22"
                    width="auto"
                    className="inline-block h-[22px] w-auto"
                  />
                ))}
              </span>
            </div>
          </div>

          <form className="t-plan w-[440px] max-w-full bg-white text-[#0f172a]" onSubmit={(e) => e.preventDefault()}>
            <div className="t-plan__products">
              <nav aria-label="Products" className="mh-products">
                <Link className="mh-product" href="/"><ProductIcon name="bus" /><span className="mh-product__label">Buses</span></Link>
                <Link className="mh-product" href="/hotels"><ProductIcon name="hotel" /><span className="mh-product__label">Hotels</span></Link>
                <Link className="mh-product" href="/flights"><ProductIcon name="flight" /><span className="mh-product__label">Flights</span></Link>
                <Link className="mh-product" href="/trains"><ProductIcon name="train" /><span className="mh-product__label">Trains</span></Link>
                <Link className="mh-product is-active" href="/tours" aria-current="page"><ProductIcon name="tour" /><span className="mh-product__label">Tours</span></Link>
              </nav>
            </div>
            <div className="t-plan__head flex items-center justify-between">
              <h2 className="t-plan__title text-2xl font-extrabold tracking-tight">
                Let&rsquo;s plan your Kenya trip together
              </h2>
              <img
                src={AVATAR}
                alt=""
                className="t-plan__avatar w-[52px] h-[52px] rounded-full object-cover bg-[#fdf2f6] shrink-0"
                width="52"
                height="52"
              />
            </div>

            <div className="t-cells t-plan__cells grid grid-cols-2 gap-[1px] overflow-hidden">
              <div className="t-cell bg-white p-[12px_16px]">
                <span className="text-[#475569] text-sm font-medium">Adults</span>
                <div className="flex items-center justify-between gap-8 h-[38px]">
                  <b className="text-[28px] font-extrabold tracking-tight leading-[38px] text-[#0f172a]">
                    {adults}
                  </b>
                  <div className="flex gap-6">
                    <button
                      type="button"
                      aria-label="Fewer adults"
                      onClick={() => setAdults((a) => Math.max(1, a - 1))}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-brand text-sm font-medium flex items-center justify-center"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="More adults"
                      onClick={() => setAdults((a) => a + 1)}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-brand text-sm font-medium flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
                <span className="mt-[2px] block overflow-hidden text-xs font-medium text-[#64748b] whitespace-nowrap truncate">
                  Age 12 and over
                </span>
              </div>
              <div className="t-cell bg-white p-[12px_16px]">
                <span className="text-[#475569] text-sm font-medium">Children</span>
                <div className="flex items-center justify-between gap-8 h-[38px]">
                  <b className="text-[28px] font-extrabold tracking-tight leading-[38px] text-[#0f172a]">
                    {children}
                  </b>
                  <div className="flex gap-6">
                    <button
                      type="button"
                      aria-label="Fewer children"
                      disabled
                      onClick={() => setChildren((c) => Math.max(0, c - 1))}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-[#cbd5e1] text-sm font-medium flex items-center justify-center cursor-default"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="More children"
                      onClick={() => setChildren((c) => c + 1)}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-brand text-sm font-medium flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
                <span className="mt-[2px] block overflow-hidden text-xs font-medium text-[#64748b] whitespace-nowrap truncate">
                  Under 12
                </span>
              </div>
              <label className="t-cell t-cell--date bg-white p-[12px_16px] cursor-pointer">
                <span className="text-[#475569] text-sm font-medium">
                  Arrival <span className="ml-[4px] text-brand text-[11px]">▾</span>
                </span>
                <span className="block h-[38px] overflow-hidden text-[#0f172a] text-[18px] font-semibold leading-[38px] whitespace-nowrap truncate">
                  <b className="mr-[4px] text-[28px] font-extrabold tracking-tight">
                    {arrival ? new Date(arrival).getDate() : 24}
                  </b>
                  {arrival ? new Date(arrival).toLocaleString("en-US", { month: "short" }) + "'" + new Date(arrival).getFullYear().toString().slice(-2) : "Dec'26"}
                </span>
                <span className="mt-[2px] block overflow-hidden text-xs font-medium text-[#64748b] whitespace-nowrap truncate">
                  {arrival ? new Date(arrival).toLocaleDateString("en-US", { weekday: "long" }) : "Thursday"}
                </span>
                <input
                  type="date"
                  name="arrival"
                  aria-label="Estimated arrival date"
                  min={minDate}
                  defaultValue={arrival || minDate}
                  onChange={(e) => setArrival(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer border-0 p-0"
                  autoComplete="off"
                />
              </label>
              <div className="t-cell bg-white p-[12px_16px]">
                <span className="text-[#475569] text-sm font-medium">Trip length</span>
                <div className="flex items-center justify-between gap-8 h-[38px]">
                  <b className="text-[28px] font-extrabold tracking-tight leading-[38px] text-[#0f172a]">
                    {days}<small className="text-[18px] font-medium"> days</small>
                  </b>
                  <div className="flex gap-6">
                    <button
                      type="button"
                      aria-label="Fewer days"
                      onClick={() => setDays((d) => Math.max(1, d - 1))}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-brand text-sm font-medium flex items-center justify-center"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="More days"
                      onClick={() => setDays((d) => d + 1)}
                      className="w-[30px] h-[30px] rounded-full border border-[#dbe2ea] bg-white text-brand text-sm font-medium flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
                <span className="mt-[2px] block overflow-hidden text-xs font-medium text-[#64748b] whitespace-nowrap truncate">
                  You can change it later
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="t-plan__cta mt-18 block w-full h-[54px] rounded-full cursor-pointer text-white font-extrabold text-[18px] uppercase"
            >
              Start customising
            </button>
            <p className="t-plan__note mt-12 text-center text-xs text-[#64748b]">
              No strings attached. We&rsquo;ll design your trip — no cost, no commitment.
            </p>
          </form>
        </div>
      </section>

      <main className="t-main max-w-[1280px] mx-auto px-40 pt-56 pb-72">
        <div className="t-section-head flex flex-wrap items-end justify-between gap-20 mb-24">
          <div>
            <h2 className="t-h2 text-5xl font-bold leading-1.15 tracking-tight">
              Top packages for your Kenya trip
            </h2>
            <p className="mt-6 text-sm text-[#64748b]">
              Hand-picked Kenya packages · prices per person sharing (pps)
            </p>
          </div>
          <span className="t-count px-14 py-8 rounded-full border border-[#e6e6ec] bg-white text-sm font-semibold">
            {PACKAGES.length} packages
          </span>
        </div>

        <div className="t-filters flex flex-wrap gap-8 -my-8 mb-22">
          {FILTERS.map((filter, i) => (
            <button
              key={filter}
              type="button"
              className={`t-filter px-16 py-8 rounded-full border border-[#e6e6ec] bg-white text-[#0f172a] text-sm font-semibold cursor-pointer ${i === 0 ? "is-on bg-[#fdf2f6] border-[#f5c6d8] text-brand" : ""}`}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="t-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-22">
          {PACKAGES.map((pkg) => (
            <article
              key={pkg.slug}
              className="t-card bg-white border border-[#e6e6ec] rounded-18 overflow-hidden flex flex-col transition-all duration-200 hover:shadow-[0_14px_34px_rgba(15,23,42,0.1)] hover:border-[#f5c6d8]"
            >
              <Link href={`/tours/${pkg.slug}`} className="t-card__media block h-[200px] bg-[#eef1f5] relative">
                <img
                  src={pkg.image}
                  alt={pkg.alt}
                  className="w-full h-full object-cover"
                  sizes="(max-width: 700px) 100vw, 400px"
                />
                <span className="absolute top-12 left-12 px-11 py-[5px] rounded-full bg-white text-[#0f172a] text-[12.5px] font-semibold">
                  {pkg.days}
                </span>
                {pkg.tag && (
                  <span className="absolute top-12 right-12 px-11 py-[5px] rounded-full bg-brand text-white text-[12px] font-semibold">
                    {pkg.tag}
                  </span>
                )}
              </Link>
              <div className="t-card__body p-[18px_20px_20px] flex flex-col gap-10 flex-1">
                <Link href={`/tours/${pkg.slug}`} className="t-card__title text-[19px] font-bold leading-1.3 text-[#0f172a] hover:text-brand no-underline">
                  {pkg.title}
                </Link>
                <div className="t-card__route flex items-center gap-6 text-[#334155] text-sm">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#cf2264" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                    <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" />
                    <circle cx="12" cy="10" r="2.4" />
                  </svg>
                  <span>{pkg.route}</span>
                </div>
                <div className="t-chips flex flex-wrap gap-6">
                  {pkg.chips.map((chip, i) => (
                    <span key={i} className="t-chip px-10 py-4 rounded-full bg-[#fdf2f6] text-brand text-[12px] font-medium">
                      {chip}
                    </span>
                  ))}
                </div>
                <div className="t-card__foot mt-auto flex items-end justify-between gap-12 pt-14 border-t border-[#e6e6ec]">
                  <div>
                    <div className="t-card__from text-[12.5px] text-[#64748b]">From USD</div>
                    <div className="t-card__price text-[24px] font-bold leading-1.1">
                      {pkg.price}<span className="ml-[2px] text-[12.5px] font-medium text-[#64748b]">{pkg.priceUnit}</span>
                    </div>
                  </div>
                  <Link
                    href={`/tours/${pkg.slug}`}
                    className="t-btn inline-flex items-center justify-center gap-6 border-0 bg-brand text-white px-18 py-12 rounded-10 text-[14.5px] font-semibold text-center transition-colors hover:bg-[#a81950]"
                  >
                    View trip
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </Link>
                </div>
                <Link
                  href={`/tours/request?package=${pkg.slug}`}
                  className="t-link self-start text-[13.5px] font-semibold"
                >
                  Customise this trip →
                </Link>
              </div>
            </article>
          ))}
          <article className="t-custom flex flex-col">
            <div className="t-custom__icon w-[52px] h-[52px] rounded-14 bg-brand text-white flex items-center justify-center shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
              </svg>
            </div>
            <div>
              <h3 className="t-custom__title text-2xl font-bold leading-1.25">
                Don&rsquo;t see your trip? Build a custom package.
              </h3>
              <p className="t-custom__text mt-8 text-[#334155] text-sm leading-1.6">
                Tell us when you land, who&rsquo;s coming and what you love. Our team sends you a tailored proposal.
              </p>
            </div>
            <ul className="t-ticks flex flex-col gap-10">
              {["Free proposal within 24 hours", "Planned by local Kenya experts", "Pay with M-Pesa, Airtel or card"].map(
                (text, i) => (
                  <li key={i} className="flex items-center gap-10 text-sm font-medium text-[#334155]">
                    <span className="t-ticks__dot w-[20px] h-[20px] rounded-full bg-[#15803d] text-white flex items-center justify-center shrink-0">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12l5 5 9-10" />
                      </svg>
                    </span>
                    {text}
                  </li>
                )
              )}
            </ul>
            <Link
              href="/tours/request"
              className="t-btn t-btn--block w-full py-[15px] rounded-12 text-[15.5px] mt-auto"
            >
              Request custom package
            </Link>
          </article>
        </div>

        <section className="t-why mt-72 bg-[#fdf2f6] border border-[#f5c6d8] rounded-24 p-40 flex flex-col gap-28">
          <div className="t-why__intro max-w-[640px]">
            <h2 className="t-h2 text-4xl font-bold leading-1.15 tracking-tight">
              Why book Kenya tours on BuuPass?
            </h2>
            <p className="mt-10 text-[#334155] text-lg leading-1.65">
              Every package is checked by our team, prices are clear up front, and your bus, flight, hotel and tour all live in one booking.
            </p>
          </div>
          <div className="t-why__grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-16">
            {[
              { n: "1", title: "Hand-picked packages", body: "Every itinerary is checked by our team and reviewed by real travellers." },
              { n: "2", title: "Every trip is customisable", body: "Change dates, lodges or days — our team handles it." },
              { n: "3", title: "Local support, 7 days a week", body: "Phone, chat and WhatsApp from 8:00 AM to 10:00 PM." },
              { n: "4", title: "One booking for everything", body: "Add the SGR, a flight or a Nairobi hotel to your tour in a few taps." },
            ].map((card, i) => (
              <div key={i} className="t-why__card bg-white rounded-18 p-22 flex flex-col gap-12 shadow-[0_1px_3px_rgba(22,26,64,0.05)]">
                <span className="t-why__n w-[42px] h-[42px] rounded-12 bg-brand text-white flex items-center justify-center shrink-0 text-lg font-bold">
                  {card.n}
                </span>
                <div className="t-why__title text-lg font-semibold">{card.title}</div>
                <div className="t-why__body text-sm leading-1.6 text-[#64748b]">{card.body}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="t-reviews mt-24 bg-[#f7f7f9] rounded-24 p-40 overflow-hidden">
          <div className="t-section-head mb-28">
            <div>
              <h2 className="t-h2 text-4xl font-bold leading-1.15 tracking-tight">
                What travellers say
              </h2>
              <p className="t-sub mt-6 text-sm text-[#64748b]">
                Reviews from BuuPass tour customers
              </p>
            </div>
            <div className="t-reviews__ctl flex items-center gap-20 flex-wrap">
              <div className="t-reviews__score flex items-center gap-10">
                <span className="text-[30px] font-bold leading-1">4.8</span>
                <div className="flex flex-col gap-2">
                  <div className="t-stars text-[#ec5b24] text-sm tracking-[2px]">★★★★★</div>
                  <small className="text-[#64748b]">1,200+ reviews</small>
                </div>
              </div>
              <div className="t-reviews__arrows flex gap-8">
                <button type="button" aria-label="Previous reviews" className="t-round w-[46px] h-[46px] rounded-full border border-[#dbe2ea] bg-white text-[#0f172a] flex items-center justify-center cursor-pointer hover:border-brand hover:text-brand">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 12H5M11 6l-6 6 6 6" />
                  </svg>
                </button>
                <button type="button" aria-label="Next reviews" className="t-round t-round--pink w-[46px] h-[46px] rounded-full border-0 bg-brand text-white flex items-center justify-center cursor-pointer hover:bg-[#a81950]">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
          <div className="t-reviews__track flex gap-16 overflow-x-auto scroll-snap-x scroll-snap-mandatory px-40 pb-4 scroll-[scrollbar-width:none] no-scrollbar">
            {[
              {
                quote: "Landed at JKIA and the driver was already waiting. Three perfect days in the Mara, and paying by M-Pesa was so easy.",
                name: "Amina K.",
                trip: "Masai Mara Classic · Sep 2026",
                initial: "A",
              },
              {
                quote: "We asked for a mix of safari and beach. The proposal came the next morning and they swapped a lodge for us without any fuss.",
                name: "David &amp; Ruth",
                trip: "Custom trip · Aug 2026",
                initial: "D",
              },
              {
                quote: "Ideal for a long layover. Baby elephants, giraffes and back at the airport with time to spare.",
                name: "Sanjay P.",
                trip: "Nairobi City Tour · Jul 2026",
                initial: "S",
              },
              {
                quote: "The SGR tickets were in the same booking as the resort. Smooth from Nairobi Terminus all the way to the beach.",
                name: "Wanjiru M.",
                trip: "Diani Beach Escape · Jun 2026",
                initial: "W",
              },
              {
                quote: "We ticked off all of the Samburu Special Five on the first afternoon. Great value for three days and very well organised.",
                name: "Lukas H.",
                trip: "Samburu Wildlife Safari · May 2026",
                initial: "L",
              },
              {
                quote: "The sunset dhow and the Old Town walk were the highlights of our year. Customer care answered on WhatsApp within minutes.",
                name: "Fatma O.",
                trip: "Lamu Island Getaway · Apr 2026",
                initial: "F",
              },
            ].map((review, i) => (
              <div
                key={i}
                className="t-review shrink-0 w-[min(360px,82vw)] snap-start bg-white border border-[#e6e6ec] rounded-18 p-22 flex flex-col gap-12"
              >
                <span className="t-stars text-[#ec5b24] text-sm tracking-[2px]">★★★★★</span>
                <p className="text-[#334155] text-sm leading-1.65 flex-1">{review.quote}</p>
                <div className="t-review__by flex items-center gap-10 pt-12 border-t border-[#e6e6ec]">
                  <span className="t-review__initial w-[36px] h-[36px] rounded-full bg-[#fdf2f6] text-brand text-[14px] font-bold flex items-center justify-center shrink-0">
                    {review.initial}
                  </span>
                  <div>
                    <strong className="block text-sm font-semibold">{review.name}</strong>
                    <small className="block text-[12px] text-[#64748b]">{review.trip}</small>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="t-how mt-64 bg-white border border-[#e6e6ec] rounded-20 p-32">
          <h2 className="t-how__title mb-24 text-3xl font-bold">How custom packages work</h2>
          <div className="t-how__grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-28">
            {[
              { n: "1", title: "Share your dates", body: "Tell us when you land, how long you have and what you want to see." },
              { n: "2", title: "Get a tailored proposal", body: "Our team builds your itinerary and price within 24 hours." },
              { n: "3", title: "Book &amp; pay on BuuPass", body: "Confirm the trip and pay securely with M-Pesa, Airtel Money or card." },
            ].map((step, i) => (
              <div key={i} className="t-how__step flex gap-14">
                <span className="t-how__n w-[40px] h-[40px] rounded-full bg-[#fdf2f6] text-brand text-[16px] font-bold flex items-center justify-center shrink-0">
                  {step.n}
                </span>
                <div>
                  <strong className="block text-lg font-semibold">{step.title}</strong>
                  <p className="mt-4 text-[#334155] text-sm leading-1.6">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="t-cta mt-24 relative rounded-22 overflow-hidden bg-[#161a40]">
          <img
            src={CTA_BG}
            alt=""
            className="t-cta__bg absolute inset-0 -z-10 w-full h-full object-cover"
            sizes="(max-width: 1232px) 100vw, 1184px"
          />
          <div className="t-cta__shade absolute inset-0 -z-10 bg-gradient-to-r from-[#161a40]/92 via-[#161a40]/60 to-[#161a40]/30" />
          <div className="t-cta__inner relative z-10 flex flex-wrap items-center justify-between">
            <div className="max-w-[560px]">
              <h2 className="text-[30px] font-bold leading-1.2 text-white">Not sure where to start? Talk to a travel expert.</h2>
              <p className="mt-8 text-[#e2e8f0] text-sm">Call or WhatsApp us 8:00 AM – 10:00 PM, or get a free tailor-made proposal.</p>
            </div>
            <div className="t-cta__actions flex flex-wrap gap-12">
              <Link href="/tours/request" className="t-btn t-btn--lg inline-flex items-center justify-center gap-6 px-24 py-14 rounded-12 text-[15px] min-h-[48px]">
                Start planning
              </Link>
              <Link href="tel:+254715763362" className="t-btn t-btn--lg t-btn--white inline-flex items-center justify-center gap-6 px-24 py-14 rounded-12 text-[15px] min-h-[48px]">
                +254715763362
              </Link>
            </div>
          </div>
        </section>

        <details className="t-credits mt-40 text-sm text-[#64748b]">
          <summary className="cursor-pointer font-semibold">Photo credits</summary>
          <p className="mt-8">Accommodation photos show the area and style of stay, not necessarily the named property.</p>
          <ul className="columns-[320px_2] column-gap-24">
            {[
              "Safari vehicles in Maasai Mara National Reserve, Kenya.jpg by Daniel Case — CC BY-SA 4.0",
              "African Sunset, Amboseli National Park (31568686487).jpg by Ray in Manila — CC BY 2.0",
              "Feedings at Giraffe Centre Nairobi 2025.jpg by Noroi — CC0",
              "Diani Beach overlooking the Indian Ocean.jpg by JLukorito — CC BY-SA 4.0",
              "Lamu 2015-76 (24088960521).jpg by Weldon Kennedy from London, UK — CC BY 2.0",
              "Safari vehicle parked under acacia tree on savanna, Maasai Mara, Kenya.jpg by Daniel Case — CC BY-SA 4.0",
              "Grevy's zebras in Samburu National Reserve, Kenya.jpg by Daniel Case — CC BY-SA 4.0",
            ].map((credit, i) => (
              <li key={i} className="mb-4 break-inside-avoid">{credit}</li>
            ))}
          </ul>
        </details>
      </main>
    </div>
  );
}
