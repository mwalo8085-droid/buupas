"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  HeadsetIcon,
  LockIcon,
  MapPinIcon,
  SearchIcon,
  UserIcon,
} from "@/components/icons";
import { useAuth } from "@/components/auth-context";
import HotelBookingDock from "@/components/HotelBookingDock";
import HotelSearchResults from "@/components/HotelSearchResults";
import { busApi, errorMessage, hotelApi } from "@/lib/api";
import type { City, HotelSearchResult } from "@/types/api";
import ProductNav from "@/components/ProductNav";
import "./HotelsHome.module.css";

// The workspace Turbopack CSS rule emits this stylesheet globally, so class names stay literal.
const styles = {
  featureSvg: "featureSvg",
  promos: "promos",
  mainPromo: "mainPromo",
  smallPromos: "smallPromos",
  hotelPage: "hotelPage",
  hero: "hero",
  heroImage: "heroImage",
  heroShade: "heroShade",
  header: "header",
  logoLink: "logoLink",
  headerLinks: "headerLinks",
  accountButton: "accountButton",
  accountIcon: "accountIcon",
  accountSvg: "accountSvg",
  heroCopy: "heroCopy",
  searchSection: "searchSection",
  searchPanel: "searchPanel",
  searchIntro: "searchIntro",
  searchForm: "searchForm",
  fields: "fields",
  field: "field",
  destinationField: "destinationField",
  inputWithIcon: "inputWithIcon",
  fieldIcon: "fieldIcon",
  suggestions: "suggestions",
  suggestionIcon: "suggestionIcon",
  suggestionCountry: "suggestionCountry",
  dateField: "dateField",
  fieldLabel: "fieldLabel",
  dateInputs: "dateInputs",
  dateNote: "dateNote",
  compactDateTrigger: "compactDateTrigger",
  noteIcon: "noteIcon",
  guestField: "guestField",
  guestTrigger: "guestTrigger",
  chevron: "chevron",
  guestPopover: "guestPopover",
  guestRow: "guestRow",
  counter: "counter",
  doneButton: "doneButton",
  nationalityField: "nationalityField",
  selectWrap: "selectWrap",
  searchAction: "searchAction",
  searchButton: "searchButton",
  searchIcon: "searchIcon",
  searchStatus: "searchStatus",
  searchMeta: "searchMeta",
  popular: "popular",
  popularLabel: "popularLabel",
  popularChip: "popularChip",
  securePayment: "securePayment",
  secureIcon: "secureIcon",
  paymentLogos: "paymentLogos",
  content: "content",
  features: "features",
  featureCard: "featureCard",
  featureIcon: "featureIcon",
  destinationsSection: "destinationsSection",
  sectionHeading: "sectionHeading",
  destinationGrid: "destinationGrid",
  destinationCard: "destinationCard",
  featuredDestination: "featuredDestination",
  cardShade: "cardShade",
  rating: "rating",
  destinationInfo: "destinationInfo",
  exploreLink: "exploreLink",
  arrowIcon: "arrowIcon",
  seoDestinations: "seoDestinations",
  cityLinks: "cityLinks",
  cityArrow: "cityArrow",
  seoAbout: "seoAbout",
  faqSection: "faqSection",
  faqList: "faqList",
  footer: "footer",
  footerInner: "footerInner",
  footerBrand: "footerBrand",
  supportLink: "supportLink",
  supportIcon: "supportIcon",
  footerColumn: "footerColumn",
  footerBottom: "footerBottom",
  helpButton: "helpButton",
  helpIcon: "helpIcon",
  mobileNav: "mobileNav",
  mobileNavActive: "mobileNavActive",
  mobileHomeIcon: "mobileHomeIcon",
  mobileTripIcon: "mobileTripIcon",
  mobileUserIcon: "mobileUserIcon",
} as const;

const DESTINATIONS = [
  {
    city: "Nairobi",
    region: "Nairobi, Kenya",
    details: "120 properties • City vibes & safari gateways",
    image: "/hotels/nairobi.jpg",
    span: "featured",
  },
  {
    city: "Mombasa",
    region: "Mombasa, Kenya Coast",
    details: "Beachfront stays • Swahili culture",
    image: "/hotels/mombasa.jpg",
    span: "",
  },
  {
    city: "Eldoret",
    region: "Eldoret, Kenya",
    details: "Highland air • Training hubs",
    image: "/hotels/eldoret.png",
    span: "",
  },
  {
    city: "Dubai",
    region: "Dubai, United Arab Emirates",
    details: "Skyline icons • Desert escapes",
    image: "/hotels/dubai.jpg",
    span: "",
  },
  {
    city: "Cape Town",
    region: "Cape Town, South Africa",
    details: "Table Mountain • Ocean views",
    image: "/hotels/cape-town.jpg",
    span: "",
  },
];

const POPULAR_CITIES = [
  "Nairobi",
  "Mombasa",
  "Diani",
  "Kisumu",
  "Nakuru",
];

const CITY_LINKS = [
  ["Nairobi", "Nairobi County"],
  ["Mombasa", "Kenya Coast"],
  ["Diani Beach", "Kenya South Coast"],
  ["Kisumu", "Lake Victoria"],
  ["Naivasha", "Rift Valley"],
  ["Nakuru", "Rift Valley"],
  ["Watamu", ""],
  ["Malindi", ""],
  ["Kilifi", ""],
  ["Lamu", ""],
  ["Eldoret", ""],
  ["Nanyuki", ""],
  ["Nyeri", ""],
  ["Meru", ""],
  ["Thika", ""],
  ["Kakamega", ""],
  ["Kitale", ""],
  ["Kampala", ""],
  ["Dubai", ""],
  ["Cape Town", ""],
];

const FAQS = [
  {
    question: "How do I book a cheap hotel in Kenya on BuuPass?",
    answer:
      "Enter your destination, dates and guests, then sort results by lowest price. You will see the total price for your stay before you pay.",
  },
  {
    question: "Can I pay for my hotel with M-Pesa?",
    answer:
      "Yes. You can pay with M-Pesa, Airtel Money or a debit/credit card.",
  },
  {
    question: "Which destinations can I book?",
    answer:
      "You can book hotels across Kenya, including Nairobi, Mombasa, Diani, Kisumu, Naivasha and Nakuru, as well as Kampala, Dubai and Cape Town.",
  },
  {
    question: "Can I cancel or change my booking?",
    answer:
      "It depends on the rate you choose. Every room shows whether it is refundable and lists its cancellation policy before you pay.",
  },
  {
    question: "How do I contact BuuPass customer care?",
    answer:
      "Our team is available from 8:00 AM to 10:00 PM by phone, chat or email.",
  },
];

const FEATURES = [
  {
    title: "Flexible payments",
    description:
      "Pay with M-Pesa, Airtel Money, credit cards or bank transfers. We have you fully covered.",
    icon: "payments",
  },
  {
    title: "Great customer care",
    description:
      "Get excellent customer service available 8:00 AM to 10:00 PM, via phone, chat or email.",
    icon: "support",
  },
  {
    title: "Enjoy convenience",
    description:
      "Book anytime from the convenience of your office, home, school, or market.",
    icon: "convenience",
  },
];

const dateInputValue = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDate = (date: string) => {
  if (!date) return "Add date";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
  });
};

const formatDateRange = (checkIn: string, checkOut: string) => {
  if (!checkIn || !checkOut) return "Choose your dates";
  const format = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString("en-KE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  return `${format(checkIn)} - ${format(checkOut)}`;
};

const calendarWeekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const dateFromInput = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

const calendarDays = (month: Date) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
};

const dateKey = (date: Date) => dateInputValue(date);

function FeatureIcon({ name }: { name: string }) {
  if (name === "support") {
    return <HeadsetIcon className={styles.featureSvg} />;
  }
  if (name === "convenience") {
    return <CalendarIcon className={styles.featureSvg} />;
  }
  return <LockIcon className={styles.featureSvg} />;
}

function PromoBanners() {
  return (
    <section className={styles.promos} aria-label="Hotel offers">
      <a className={styles.mainPromo} href="/hotels/home" aria-label="Explore BuuPass offers">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/hotels/promo-wide.webp"
          alt="Discover more with BuuPass"
          width={1905}
          height={375}
        />
      </a>
      <div className={styles.smallPromos}>
        <a href="/hotels/home" aria-label="Explore BuuPass hotel offers">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hotels/promo-1.webp" alt="BuuPass travel offer" width={320} height={250} />
        </a>
        <a href="/hotels/home" aria-label="Explore BuuPass travel deals">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hotels/promo-2.webp" alt="BuuPass travel deal" width={320} height={250} />
        </a>
      </div>
    </section>
  );
}

export default function HotelsHome() {
  const { openAuth, user } = useAuth();
  const [destination, setDestination] = useState("");
  const [destinationOpen, setDestinationOpen] = useState(false);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState<GuestCounts>({
    adults: 1,
    children: 0,
    rooms: 1,
  });
  const [guestOpen, setGuestOpen] = useState(false);
  const [nationality, setNationality] = useState("Kenya");
  const [searchStatus, setSearchStatus] = useState("");
  const [searching, setSearching] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState<City[]>([]);
  const [results, setResults] = useState<HotelSearchResult | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1, 12);
  });
  const [draftCheckIn, setDraftCheckIn] = useState("");
  const [draftCheckOut, setDraftCheckOut] = useState("");

  useEffect(() => {
    if (!destinationOpen) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      busApi
        .cities(destination.trim(), 5, controller.signal)
        .then(setCitySuggestions)
        .catch(() => {
          if (!controller.signal.aborted) setCitySuggestions([]);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [destination, destinationOpen]);

  const changeGuestCount = (
    field: keyof GuestCounts,
    amount: number,
  ) => {
    setGuests((current) => ({
      ...current,
      [field]: Math.max(field === "adults" || field === "rooms" ? 1 : 0, current[field] + amount),
    }));
  };

  const selectDestination = (city: string) => {
    setDestination(city);
    setDestinationOpen(false);
    setSearchStatus("");
    setResults(null);
  };

  const openDatePicker = () => {
    const tomorrow = new Date();
    tomorrow.setHours(12, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const followingDay = new Date(tomorrow);
    followingDay.setDate(followingDay.getDate() + 1);
    const nextCheckIn = checkIn || dateInputValue(tomorrow);
    const nextCheckOut = checkOut || dateInputValue(followingDay);
    setDraftCheckIn(nextCheckIn);
    setDraftCheckOut(nextCheckOut);
    const anchor = dateFromInput(nextCheckIn);
    setCalendarMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12));
    setDatePickerOpen(true);
  };

  const selectDraftDate = (value: string) => {
    if (!draftCheckIn || draftCheckOut || value <= draftCheckIn) {
      setDraftCheckIn(value);
      setDraftCheckOut("");
      return;
    }
    setDraftCheckOut(value);
  };

  const applyDraftDates = () => {
    if (!draftCheckIn || !draftCheckOut) return;
    setCheckIn(draftCheckIn);
    setCheckOut(draftCheckOut);
    setDatePickerOpen(false);
  };

  const clearDraftDates = () => {
    setDraftCheckIn("");
    setDraftCheckOut("");
    setCheckIn("");
    setCheckOut("");
    setDatePickerOpen(false);
  };

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!destination.trim()) {
      setSearchStatus("Choose a destination to search.");
      setDestinationOpen(true);
      return;
    }
    if (!checkIn || !checkOut) {
      setSearchStatus("Choose your check-in and check-out dates.");
      return;
    }
    if (checkOut <= checkIn) {
      setSearchStatus("Check-out must be after check-in.");
      return;
    }

    setSearching(true);
    setSearchStatus("");
    setDestinationOpen(false);
    setGuestOpen(false);

    try {
      const result = await hotelApi.search({
        destination: destination.trim(),
        checkIn,
        checkOut,
        rooms: guests.rooms,
        adults: guests.adults,
        children: guests.children,
      });
      setResults(result);
      setSearchStatus(
        result.hotels.length === 0
          ? `No stays available in ${destination} for ${formatDate(checkIn)} – ${formatDate(checkOut)}.`
          : `${result.hotels.length} stay${result.hotels.length === 1 ? "" : "s"} in ${destination} for ${formatDate(checkIn)} – ${formatDate(checkOut)}.`,
      );
    } catch (cause) {
      setResults(null);
      setSearchStatus(errorMessage(cause, "Hotel search failed. Please try again."));
    } finally {
      setSearching(false);
    }
  };

  const chooseCity = (city: string) => {
    selectDestination(city);
    document.getElementById("hotel-search")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const guestSummary = `${guests.adults} Adult${guests.adults === 1 ? "" : "s"} • ${guests.children} Children • ${guests.rooms} Room${guests.rooms === 1 ? "" : "s"}`;
  const nightCount =
    checkIn && checkOut
      ? Math.max(
          1,
          Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000),
        )
      : 0;

  return (
    <div className={styles.hotelPage}>
      <section className={styles.hero}>
        <div className={styles.heroImage} aria-hidden="true" />
        <div className={styles.heroShade} aria-hidden="true" />

        <header className={styles.header}>
          <a href="/hotels/home" className={styles.logoLink} aria-label="BuuPass Hotels home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/buupass-lg.webp"
              alt="BuuPass"
              width={128}
              height={29}
            />
            <span>Hotels</span>
          </a>
          <nav className={styles.headerLinks} aria-label="Hotel navigation">
            <Link href="/">Buses</Link>
            <a href="/flights/">Flights</a>
            <a href="/tours">Tours</a>
          </nav>
          <button
            type="button"
            className={styles.accountButton}
            onClick={openAuth}
          >
            <span className={styles.accountIcon}>
              <UserIcon className={styles.accountSvg} />
            </span>
            <span>{user?.name?.split(" ")[0] || "Manage my account"}</span>
          </button>
        </header>

        <div className={styles.heroCopy}>
          <p>Why Pay More for the Same Hotel?</p>
          <h1>Book hotels in Kenya at exclusive BuuPass rates</h1>
        </div>
      </section>

      <main>
        <HotelBookingDock className={styles.searchSection}>
          <section id="hotel-search" aria-label="Search hotels">
            <div className={`${styles.searchPanel} dock-surface`}>
              <ProductNav activeProduct="Hotels" />
              <p className={styles.searchIntro}>Hotels across Kenya at exclusive BuuPass rates</p>
              <form className={styles.searchForm} onSubmit={handleSearch}>
                <div className={styles.fields}>
                  <div className={`${styles.field} ${styles.destinationField}`}>
                    <label htmlFor="hotel-destination">Where are you staying?</label>
                    <div className={styles.inputWithIcon}>
                      <MapPinIcon className={styles.fieldIcon} />
                      <input
                        id="hotel-destination"
                        type="text"
                        autoComplete="off"
                        placeholder="City, area or hotel name"
                        value={destination}
                        onFocus={() => setDestinationOpen(true)}
                        onChange={(event) => {
                          setDestination(event.target.value);
                          setDestinationOpen(true);
                          setSearchStatus("");
                        }}
                      />
                    </div>
                    {destinationOpen && citySuggestions.length > 0 && (
                      <div className={styles.suggestions} role="listbox" aria-label="Suggested destinations">
                        {citySuggestions.map((city) => (
                          <button
                            key={city.id}
                            type="button"
                            role="option"
                            aria-selected={destination === city.name}
                            onClick={() => selectDestination(city.name)}
                          >
                            <MapPinIcon className={styles.suggestionIcon} />
                            <span>{city.name}</span>
                            <span className={styles.suggestionCountry}>{city.country}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={`${styles.field} ${styles.dateField}`}>
                    <span className={styles.fieldLabel}>Check In &amp; Check Out</span>
                    <button
                      type="button"
                      className={styles.compactDateTrigger}
                      onClick={openDatePicker}
                      aria-label="Choose check-in and check-out dates"
                    >
                      {formatDateRange(checkIn, checkOut)}
                    </button>
                    <div className={styles.dateInputs}>
                      <label><span>Check-in</span><input id="hotel-check-in" aria-label="Check-in date" type="text" readOnly value={checkIn ? formatDate(checkIn) : "Add date"} onClick={openDatePicker} /></label>
                      <label><span>Check-out</span><input aria-label="Check-out date" type="text" readOnly value={checkOut ? formatDate(checkOut) : "Add date"} onClick={openDatePicker} /></label>
                    </div>
                    <span className={styles.dateNote}><CalendarIcon className={styles.noteIcon} />{checkIn && checkOut ? `${nightCount} night${nightCount === 1 ? "" : "s"}` : "Choose your dates"}</span>
                    {datePickerOpen && (
                      <div className="hotel-date-backdrop" role="presentation" onClick={() => setDatePickerOpen(false)}>
                        <div className="hotel-date-sheet" role="dialog" aria-modal="true" aria-label="Choose hotel dates" onClick={(event) => event.stopPropagation()}>
                          <header className="hotel-date-header">
                            <button type="button" aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}>‹</button>
                            <div>
                              <span>{calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
                              <span>{new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1, 12).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
                            </div>
                            <button type="button" aria-label="Next month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}>›</button>
                          </header>
                          <div className="hotel-calendar-grid">
                            {[0, 1].map((offset) => {
                              const month = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1, 12);
                              const today = new Date();
                              today.setHours(0, 0, 0, 0);
                              return (
                                <article key={dateKey(month)}>
                                  <div className="hotel-calendar-weekdays">{calendarWeekdays.map((day) => <span key={day}>{day}</span>)}</div>
                                  <div className="hotel-calendar-days">
                                    {calendarDays(month).map((date) => {
                                      const value = dateKey(date);
                                      const disabled = date < today;
                                      const selected = value === draftCheckIn || value === draftCheckOut;
                                      const inRange = Boolean(draftCheckIn && draftCheckOut && value > draftCheckIn && value < draftCheckOut);
                                      return <button key={value} type="button" disabled={disabled} className={`${date.getMonth() !== month.getMonth() ? "other-month " : ""}${selected ? "selected " : ""}${inRange ? "in-range" : ""}`} onClick={() => selectDraftDate(value)}>{date.getDate()}</button>;
                                    })}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                          <div className="hotel-date-summary">
                            <div><span>Check-in</span><strong>{draftCheckIn ? formatDate(draftCheckIn) : "Add date"}</strong></div>
                            <div><span>Check-out</span><strong>{draftCheckOut ? formatDate(draftCheckOut) : "Add date"}</strong></div>
                            <div><span>Stay</span><strong>{draftCheckIn && draftCheckOut ? `${Math.max(1, Math.round((Date.parse(draftCheckOut) - Date.parse(draftCheckIn)) / 86_400_000))} night${draftCheckIn === draftCheckOut ? "" : "s"}` : "—"}</strong></div>
                          </div>
                          <footer className="hotel-date-footer"><button type="button" onClick={clearDraftDates}>Clear</button><button type="button" onClick={applyDraftDates} disabled={!draftCheckIn || !draftCheckOut}>Apply</button></footer>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={`${styles.field} ${styles.guestField}`}>
                    <span className={styles.fieldLabel}>Rooms &amp; guests</span>
                    <button type="button" className={styles.guestTrigger} aria-expanded={guestOpen} onClick={() => setGuestOpen((open) => !open)}>
                      <span>{guestSummary}</span><ChevronDownIcon className={styles.chevron} />
                    </button>
                    {guestOpen && (
                      <div className={styles.guestPopover}>
                        {([ ["adults", "Adults", "Ages 13 or above"], ["children", "Children", "Ages 0–12"], ["rooms", "Rooms", "Number of rooms"] ] as const).map(([key, title, detail]) => (
                          <div className={styles.guestRow} key={key}>
                            <span><strong>{title}</strong><small>{detail}</small></span>
                            <span className={styles.counter}><button type="button" aria-label={`Decrease ${title.toLowerCase()}`} onClick={() => changeGuestCount(key, -1)}>−</button><b>{guests[key]}</b><button type="button" aria-label={`Increase ${title.toLowerCase()}`} onClick={() => changeGuestCount(key, 1)}>+</button></span>
                          </div>
                        ))}
                        <button type="button" className={styles.doneButton} onClick={() => setGuestOpen(false)}>Done</button>
                      </div>
                    )}
                  </div>

                  <div className={`${styles.field} ${styles.nationalityField}`}>
                    <label htmlFor="hotel-nationality">Nationality</label>
                    <div className={styles.selectWrap}>
                      <select id="hotel-nationality" value={nationality} onChange={(event) => setNationality(event.target.value)}>
                        <option>Kenya</option><option>Uganda</option><option>Tanzania</option><option>South Africa</option><option>United Kingdom</option><option>United States</option>
                      </select>
                      <ChevronDownIcon className={styles.chevron} />
                    </div>
                    <small>Rates vary by nationality</small>
                  </div>
                </div>
                <div className={styles.searchAction}><button className={styles.searchButton} type="submit" disabled={searching}><SearchIcon className={styles.searchIcon} />{searching ? "Searching…" : "Search"}</button></div>
                {searchStatus && <p className={styles.searchStatus} role="status">{searchStatus}</p>}
              </form>
              <div className={styles.searchMeta}>
                <div className={styles.popular}><span className={styles.popularLabel}>Popular:</span>{POPULAR_CITIES.map((city) => <button key={city} type="button" className={styles.popularChip} onClick={() => selectDestination(city)}>{city}</button>)}</div>
                <div className={styles.securePayment}><span><LockIcon className={styles.secureIcon} />Pay securely with</span><div className={styles.paymentLogos} aria-label="Payment methods"><img src="/images/brands/mpesa.webp" alt="M-Pesa" width={54} height={24} /><img src="/images/brands/airtel.webp" alt="Airtel Money" width={46} height={24} /><img src="/images/brands/visa.png" alt="Visa" width={42} height={24} /></div></div>
              </div>
            </div>
          </section>
        </HotelBookingDock>

        {results && <HotelSearchResults result={results} />}

        <div className={styles.content}>
          <PromoBanners />

          <section className={styles.features} aria-label="Why book with BuuPass">
            {FEATURES.map((feature) => (
              <article className={styles.featureCard} key={feature.title}>
                <span className={styles.featureIcon}>
                  <FeatureIcon name={feature.icon} />
                </span>
                <div>
                  <h2>{feature.title}</h2>
                  <p>{feature.description}</p>
                </div>
              </article>
            ))}
          </section>

          <section className={styles.destinationsSection}>
            <div className={styles.sectionHeading}>
              <span>Hand-picked stays</span>
              <h2>Top Destination</h2>
              <p>Popular destination</p>
            </div>
            <div className={styles.destinationGrid}>
              {DESTINATIONS.map((destinationCard) => (
                <a
                  href={`/hotels/home?destination=${encodeURIComponent(destinationCard.city)}`}
                  key={destinationCard.city}
                  className={`${styles.destinationCard} ${destinationCard.span ? styles.featuredDestination : ""}`}
                  onClick={(event) => {
                    event.preventDefault();
                    chooseCity(destinationCard.city);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={destinationCard.image}
                    alt={destinationCard.city}
                    loading="lazy"
                  />
                  <span className={styles.cardShade} />
                  <span className={styles.rating}>★ 5.0</span>
                  <span className={styles.destinationInfo}>
                    <strong>{destinationCard.city}</strong>
                    <span>{destinationCard.region}</span>
                    <small>{destinationCard.details}</small>
                    <span className={styles.exploreLink}>
                      Explore property <ArrowRightIcon className={styles.arrowIcon} />
                    </span>
                  </span>
                </a>
              ))}
            </div>
          </section>

          <section className={styles.seoDestinations}>
            <div className={styles.sectionHeading}>
              <span>Explore by city</span>
              <h2>Popular hotel destinations</h2>
            </div>
            <div className={styles.cityLinks}>
              {CITY_LINKS.map(([city, region]) => (
                <a
                  key={city}
                  href={`/hotels/home?destination=${encodeURIComponent(city)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    chooseCity(city);
                  }}
                >
                  <span>
                    <strong>Hotels in {city}</strong>
                    {region && <small>{region}</small>}
                  </span>
                  <ArrowRightIcon className={styles.cityArrow} />
                </a>
              ))}
            </div>
          </section>

          <section className={styles.seoAbout}>
            <h2>Cheap hotels in Kenya, booked in minutes</h2>
            <p>
              BuuPass Hotels helps you compare and book hotels across Kenya,
              from business hotels in Nairobi and beach resorts in Mombasa and
              Diani to affordable stays in Kisumu, Nakuru, Eldoret and Meru.
              Search your dates, compare prices, and pay the way you prefer,
              including M-Pesa and Airtel Money.
            </p>
            <p>
              Travelling by bus or plane? Book your hotel and your ticket on
              BuuPass for one smooth trip.
            </p>
          </section>

          <section className={styles.faqSection}>
            <div className={styles.sectionHeading}>
              <h2>Frequently asked questions</h2>
            </div>
            <div className={styles.faqList}>
              {FAQS.map((faq) => (
                <details key={faq.question}>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <a href="/hotels/home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/brand/buupass-lg.webp" alt="BuuPass" width={128} height={29} />
            </a>
            <p>Better stays. Better journeys.</p>
            <a className={styles.supportLink} href="mailto:support@buupass.com">
              <HeadsetIcon className={styles.supportIcon} />
              Contact support
            </a>
          </div>
          <div className={styles.footerColumn}>
            <h2>The Company</h2>
            <a href="https://buupass.com/about-us.html">About us</a>
            <a href="https://buupass.com/contact-us.html">Contact us</a>
            <a href="/BuuPass_Website_Terms_of_Use.pdf">Terms &amp; Conditions</a>
            <a href="/BuuPass_Website_Privacy_Policy.pdf">Privacy Policy</a>
          </div>
          <div className={styles.footerColumn}>
            <h2>Popular hotels</h2>
            {["Nairobi", "Mombasa", "Diani Beach", "Kisumu", "Naivasha", "Nakuru"].map(
              (city) => (
                <a
                  key={city}
                  href={`/hotels/home?destination=${encodeURIComponent(city)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    chooseCity(city);
                  }}
                >
                  Hotels in {city}
                </a>
              ),
            )}
          </div>
          <div className={styles.footerColumn}>
            <h2>Our products</h2>
            <Link href="/">Bus</Link>
            <a href="/flights/">Flights</a>
            <a href="https://metickets.krc.co.ke/">Trains</a>
            <a href="/tours">Tours</a>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>BuuPass. All rights reserved.</span>
          <span>Pay securely with M-Pesa, Airtel Money and Visa.</span>
        </div>
      </footer>

      <a
        className={styles.helpButton}
        href="mailto:support@buupass.com"
        aria-label="Help and support"
      >
        <HeadsetIcon className={styles.helpIcon} />
        <span>Help</span>
      </a>

      <nav className={styles.mobileNav} aria-label="Hotel account navigation">
        <a className={styles.mobileNavActive} href="/hotels/home">
          <span className={styles.mobileHomeIcon}>⌂</span>
          Home
        </a>
        <button type="button" onClick={openAuth}>
          <span className={styles.mobileTripIcon}>▤</span>
          My Trips
        </button>
        <button type="button" onClick={openAuth}>
          <UserIcon className={styles.mobileUserIcon} />
          Profile
        </button>
      </nav>

    </div>
  );
}
type GuestCounts = {
  adults: number;
  children: number;
  rooms: number;
};

