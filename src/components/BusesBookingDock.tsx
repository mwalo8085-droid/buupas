"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clampSearchDate, maxSearchDate, todayValue } from "@/lib/format";
import CityPickerDialog from "@/components/CityPickerDialog";
import { busApi } from "@/lib/api";
import type { BusRoute } from "@/types/api";
import ProductNav from "@/components/ProductNav";
import {
  CalendarIcon,
  ChevronDownIcon,
  LockIcon,
  MapPinIcon,
  SearchIcon,
  SwapIcon,
} from "@/components/icons";

const PAYMENTS = [
  { src: "/images/brands/mpesa.webp", alt: "M-Pesa" },
  { src: "/images/brands/airtel.webp", alt: "Airtel Money" },
  { src: "/images/brands/mastercard.png", alt: "Mastercard" },
  { src: "/images/brands/visa.png", alt: "Visa" },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateFromValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function dateToValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// "Today" is Nairobi's calendar date (the same clock the API validates against), not the visitor's
// local date, so a visitor in another timezone can never pick a day the API treats as already past.
function startOfToday() {
  return dateFromValue(todayValue());
}

function latestBookableDate() {
  return dateFromValue(maxSearchDate());
}

function calendarDates(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

interface BusesBookingDockProps {
  children?: ReactNode;
  className?: string;
}

export default function BusesBookingDock({ children, className }: BusesBookingDockProps) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const today = todayValue();
  const [departureDate, setDepartureDate] = useState(today);
  const [stuck, setStuck] = useState(false);
  const [swapCount, setSwapCount] = useState(0);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date | null>(() => {
    const date = dateFromValue(today);
    return new Date(date.getFullYear(), date.getMonth(), 1, 12);
  });
  const [activeCityField, setActiveCityField] = useState<"from" | "to" | null>(null);
  // Active routes the admin has set up; the city picker offers exactly these.
  const [routes, setRoutes] = useState<BusRoute[] | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const datePickerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const controller = new AbortController();
    busApi
      .routes({}, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setRoutes(list);
      })
      .catch(() => {
        // The picker falls back to a built-in list of cities if routes cannot be loaded.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = wrapRef.current;
      if (!el) return;
      setStuck(el.getBoundingClientRect().top <= 64);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!datePickerOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!datePickerRef.current?.contains(event.target as Node)) {
        setDatePickerOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDatePickerOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [datePickerOpen]);

  const swap = () => {
    setFrom(to);
    setTo(from);
    setSwapCount((count) => count + 1);
  };

  if (!departureDate || !calendarMonth) {
    return null;
  }

  const currentMonth = calendarMonth ?? dateFromValue(departureDate);
  const departure = new Date(`${departureDate}T12:00:00`);
  const minimumDate = startOfToday();
  const maximumDate = latestBookableDate();
  const selectedDate = dateFromValue(departureDate);
  const dates = calendarDates(currentMonth);
  const departureDay = departure.getDate();
  const departureMonthYear = departure.toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
  const departureWeekday = departure.toLocaleDateString("en-US", {
    weekday: "long",
  });

  if (children) {
    return (
      <div
        id="booking-dock"
        ref={wrapRef}
        className={`${className ?? ""} ${stuck ? "dock-is-stuck" : ""}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      id="booking-dock"
      ref={wrapRef}
      className={`sticky top-[64px] z-[90] px-4 pb-10 lg:-mt-[150px] lg:px-[120px] ${
        stuck ? "dock-is-stuck" : ""
      }`}
    >
      <div
        className={`dock-surface relative rounded-2xl bg-white px-4 pb-12 pt-4 shadow-[0_1px_2px_0_rgba(15,23,42,0.04),0_24px_48px_-24px_rgba(15,23,42,0.18)] lg:px-6 lg:pb-12 lg:pt-16 ${
          stuck
            ? "!pb-6 !pt-4 lg:!pb-6 lg:!pt-4"
            : ""
        }`}
      >
        {/* Product tabs */}
        {!stuck && (
          <ProductNav activeProduct="Buses" />
        )}

        <p
          className={`mb-3.5 text-center text-[15px] font-bold leading-[21px] text-[#0f172a] ${
            stuck ? "hidden" : ""
          }`}
        >
          Bus ticket booking across Kenya and East Africa
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!from.trim() || !to.trim()) return;
            const params = new URLSearchParams({
              from: from.trim(),
              to: to.trim(),
              date: clampSearchDate(departureDate),
            });
            router.push(`/buses/search?${params.toString()}`);
          }}
          className={`relative flex flex-col rounded-xl border border-[#dbe2ea] lg:flex-row lg:items-stretch ${
            stuck ? "dock-form-is-stuck" : ""
          } ${swapCount > 0 ? (swapCount % 2 ? "dock-swap-forward" : "dock-swap-reverse") : ""}`}
        >
          {/* From */}
          <div className="dock-field dock-field--from relative flex flex-1 gap-3 rounded-t-xl px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc] lg:rounded-l-xl lg:rounded-tr-none">
            {stuck && (
              <span aria-hidden="true" className="dock-field-icon">
                <MapPinIcon className="h-4 w-4" />
              </span>
            )}
            <label className="flex min-w-0 flex-1 flex-col">
              <span className="dock-field-label text-[14px] font-medium leading-5 text-[#475569]">From</span>
              <div className="relative w-full">
                <input
                  value={from}
                  readOnly
                  onClick={() => setActiveCityField("from")}
                  onFocus={() => setActiveCityField("from")}
                  aria-haspopup="dialog"
                  placeholder="City or town"
                  className="h-[38px] w-full cursor-pointer bg-transparent text-[28px] font-extrabold leading-[38px] tracking-[-0.2px] text-[#0f172a] outline-none placeholder:text-[#b7c3d3]"
                />
              </div>
              <span
                className={`mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b] ${
                  stuck ? "hidden" : ""
                }`}
              >
                Boarding city or town
              </span>
            </label>
          </div>

          <span aria-hidden="true" className="dock-divider mx-6 border-t border-[#e2e8f0] lg:mx-0 lg:my-3 lg:border-l lg:border-t-0" />

          {/* To */}
          <div className="dock-field dock-field--to relative flex flex-1 gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc]">
            {stuck && (
              <span aria-hidden="true" className="dock-field-icon">
                <MapPinIcon className="h-4 w-4" />
              </span>
            )}
            <label className="flex min-w-0 flex-1 flex-col">
              <span className="dock-field-label text-[14px] font-medium leading-5 text-[#475569]">To</span>
              <div className="relative w-full">
                <input
                  value={to}
                  readOnly
                  onClick={() => setActiveCityField("to")}
                  onFocus={() => setActiveCityField("to")}
                  aria-haspopup="dialog"
                  placeholder="City or town"
                  className="h-[38px] w-full cursor-pointer bg-transparent text-[28px] font-extrabold leading-[38px] tracking-[-0.2px] text-[#0f172a] outline-none placeholder:text-[#b7c3d3]"
                />
              </div>
              <span
                className={`mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b] ${
                  stuck ? "hidden" : ""
                }`}
              >
                Destination city or town
              </span>
            </label>
            <button
              type="button"
              onClick={swap}
              aria-label="Swap origin and destination"
              className="dock-swap-button absolute -left-[18px] top-1/2 z-[1] hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-[#dbe2ea] bg-white text-brand shadow-[0_2px_6px_0_rgba(15,23,42,0.08)] transition-[border-color,box-shadow,transform] hover:scale-110 hover:border-brand lg:grid"
            >
              <SwapIcon
                className={`dock-swap-icon h-[18px] w-[18px] ${
                  swapCount % 2 ? "dock-swap-icon-reversed" : ""
                }`}
              />
            </button>
          </div>

          <span aria-hidden="true" className="dock-divider mx-6 border-t border-[#e2e8f0] lg:mx-0 lg:my-3 lg:border-l lg:border-t-0" />

          {/* Departure */}
          <div className="dock-field flex gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc] lg:w-[235px]">
            {stuck && (
              <span aria-hidden="true" className="dock-field-icon">
                <CalendarIcon className="h-4 w-4" />
              </span>
            )}
            <div ref={datePickerRef} className="relative flex min-w-0 flex-1 flex-col focus-within:rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-brand">
              <button
                type="button"
                onClick={() => {
                  setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12));
                  setDatePickerOpen((open) => !open);
                }}
                aria-haspopup="dialog"
                aria-expanded={datePickerOpen}
                aria-label={`Choose departure date, currently ${departure.toLocaleDateString("en-US", { dateStyle: "full" })}`}
                className="flex min-w-0 flex-1 flex-col text-left"
              >
                <span className="dock-field-label flex w-fit items-center gap-1.5 text-[14px] font-medium leading-5 text-[#475569]">
                  Departure {!stuck && <ChevronDownIcon className="h-3 w-3" />}
                </span>
                <span className="dock-date-value block h-[38px] text-[18px] font-semibold leading-[38px] text-[#0f172a]">
                  <b className="mr-1 text-[30px] font-extrabold leading-[38px] tracking-[-0.3px]">{departureDay}</b>
                  {departureMonthYear.slice(0, 3)}&apos;{departureMonthYear.slice(-2)}
                </span>
                <span
                  className={`mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b] ${
                    stuck ? "hidden" : ""
                  }`}
                >
                  {departureWeekday}
                </span>
              </button>
              {datePickerOpen && (
                <div
                  className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setDatePickerOpen(false);
                  }}
                >
                  <section
                    role="dialog"
                    aria-modal="true"
                    aria-label="Choose departure date"
                    className="w-full max-w-[320px] rounded-xl border border-[#dbe2ea] bg-white p-3 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.5)]"
                  >
                  <div className="flex items-center justify-between px-1 pb-2">
                    <button
                      type="button"
                      aria-label="Previous month"
                      disabled={currentMonth.getFullYear() === minimumDate.getFullYear() && currentMonth.getMonth() <= minimumDate.getMonth()}
                      onClick={() => setCalendarMonth((prev) => {
                        const current = prev ?? currentMonth;
                        return new Date(current.getFullYear(), current.getMonth() - 1, 1, 12);
                      })}
                      className="grid h-8 w-8 place-items-center rounded-full text-xl text-[#475569] transition-colors hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:text-[#cbd5e1]"
                    >
                      ‹
                    </button>
                    <span className="text-[14px] font-extrabold text-[#0f172a]">
                      {currentMonth.toLocaleDateString("en-US", { month: "long" })} {currentMonth.getFullYear()}
                    </span>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() => setCalendarMonth((prev) => {
                        const current = prev ?? currentMonth;
                        return new Date(current.getFullYear(), current.getMonth() + 1, 1, 12);
                      })}
                      className="grid h-8 w-8 place-items-center rounded-full text-xl text-[#475569] transition-colors hover:bg-[#f8fafc]"
                    >
                      ›
                    </button>
                  </div>
                  <div className="grid grid-cols-7 text-center text-[11px] font-bold text-[#64748b]">
                    {WEEKDAYS.map((day) => <span key={day} className="py-1">{day}</span>)}
                  </div>
                  <div className="grid grid-cols-7 gap-y-1 text-center">
                    {dates.map((date) => {
                      const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
                      const isSelected = date.getTime() === selectedDate.getTime();
                      const isDisabled = date < minimumDate || date > maximumDate;
                      return (
                        <button
                          key={dateToValue(date)}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            setDepartureDate(dateToValue(date));
                            setDatePickerOpen(false);
                          }}
                          className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-[12px] font-semibold transition-colors ${
                            isSelected ? "bg-brand text-white" : "hover:bg-[#fdf2f6] hover:text-brand"
                          } ${
                            isCurrentMonth ? "" : "text-[#cbd5e1]"
                          } ${isDisabled ? "cursor-not-allowed text-[#cbd5e1] hover:bg-transparent hover:text-[#cbd5e1]" : "text-[#334155]"}`}
                        >
                          {date.getDate()}
                        </button>
                      );
                    })}
                  </div>
                  </section>
                </div>
              )}
            </div>
          </div>

          <span aria-hidden="true" className="dock-divider mx-6 border-t border-[#e2e8f0] lg:mx-0 lg:my-3 lg:border-l lg:border-t-0" />

          {/* Return */}
          <div className="dock-field flex gap-3 px-[22px] py-[14px] transition-colors hover:bg-[#f8fafc] lg:w-[235px]">
            {stuck && (
              <span aria-hidden="true" className="dock-field-icon dock-field-icon--muted">
                <CalendarIcon className="h-4 w-4" />
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="dock-field-label flex items-center gap-1.5 text-[14px] font-medium leading-5 text-[#475569]">
                Return {!stuck && <ChevronDownIcon className="h-3 w-3" />}
              </span>
              <button
                type="button"
                className="dock-return-button block h-[38px] text-left text-[20px] font-extrabold leading-[38px] text-brand"
              >
                + Add return
              </button>
              <span
                className={`mt-0.5 text-[13px] font-medium leading-[18px] text-[#64748b] ${
                  stuck ? "hidden" : ""
                }`}
              >
                Book both ways together
              </span>
            </div>
          </div>

          <button
            type="submit"
            className={`dock-submit
              z-20
              flex
              h-[54px]
              min-w-[224px]
              items-center
              justify-center
              gap-[10px]
              rounded-full
              border-0
              bg-[linear-gradient(93deg,#d81f66,#b81d58_55%,#94164a)]
              px-10
              text-[21px]
              font-extrabold
              uppercase
              tracking-[1.05px]
              text-white
              whitespace-nowrap
              shadow-[0_10px_22px_-8px_rgba(207,34,100,0.6)]
              transition-[background-color,transform]
              duration-150
              ${
                stuck
                  ? "dock-submit-is-stuck"
                  : "absolute bottom-[-136px] left-1/2 -translate-x-1/2 translate-y-[1px] hover:-translate-x-1/2 hover:translate-y-0"
              }
            `}
            style={
              stuck
                ? { backgroundColor: "#b81d58", backgroundImage: "none" }
                : undefined
            }
          >
            <SearchIcon
              className={`${
                stuck ? "h-[18px] w-[18px]" : "hidden h-[18px] w-[18px]"
              }`}
            />
            <span className={stuck ? "" : "hidden"}>Search buses</span>
            <span className={stuck ? "hidden" : ""}>Search</span>
          </button>
        </form>

        {activeCityField && (
          <CityPickerDialog
            field={activeCityField}
            routes={routes}
            from={from}
            onClose={() => setActiveCityField(null)}
            onSelect={(city) => {
              if (activeCityField === "from") {
                setFrom(city);
                // Drop a destination the chosen departure city has no bus to.
                const reachable = routes?.some(
                  (route) =>
                    route.origin.name.toLowerCase() === city.toLowerCase() &&
                    route.destination.name.toLowerCase() === to.trim().toLowerCase(),
                );
                if (routes && routes.length > 0 && to && !reachable) setTo("");
              }
              if (activeCityField === "to") setTo(city);
              setActiveCityField(null);
            }}
          />
        )}

        {/* Meta row */}
        <div className={`mt-4 flex flex-col items-start justify-between gap-4 lg:flex-row lg:flex-nowrap lg:items-center lg:gap-4 lg:overflow-hidden ${stuck ? "hidden" : ""}`}>
          <div className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden">
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold leading-[22px] text-[#64748b]">
              Recent:
            </span>
            <button
              type="button"
              onClick={() => {
                setFrom("Nairobi");
                setTo("Mombasa");
              }}
              className="flex h-[34px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-full border border-[#e2e8f0] bg-white px-[14px] text-[13px] font-semibold leading-[22px] text-[#334155] transition-colors hover:border-brand hover:text-brand"
            >
              Nairobi <span aria-hidden="true" className="text-[10px] opacity-60">→</span> <span className="sr-only">to</span> Mombasa
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium leading-[22px] text-[#64748b]">
              <LockIcon className="h-3.5 w-3.5 text-[#16a34a]" /> Pay securely with
            </span>
            {PAYMENTS.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.alt} src={p.src} alt={p.alt} height={24} className="h-6 w-auto" />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
