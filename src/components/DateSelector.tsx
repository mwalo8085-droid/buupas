"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, BusIcon } from "@/components/icons";
import { addDaysValue, clampSearchDate, maxSearchDate, todayValue } from "@/lib/format";

export interface DateSelectorProps {
  from?: string;
  to?: string;
  initialDate?: string;
  initialReturnDate?: string;
  tripType?: string;
  service?: string;
  selectedFare?: { priceCents: number; currency: string };
  /** Clean URL slug of the route, e.g. `nairobi-to-kisumu`. Keeps date changes on the canonical URL. */
  routeSlug?: string;
  onChange?: (dates: { onward: Date; return?: Date }) => void;
}

const STRIP_DAYS = 7;

/** Calendar date (YYYY-MM-DD) as a local Date at noon, so daylight-saving shifts can never change the day. */
function dateFromIso(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function formatDate(date: Date, includeYear = false) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(date);
}

export default function DateSelector({
  from = "Nairobi",
  to = "Nakuru",
  initialDate = todayValue(),
  initialReturnDate,
  tripType = "One way",
  service = "Buses",
  selectedFare,
  routeSlug,
  onChange,
}: DateSelectorProps) {
  const routePathSlug = routeSlug ?? `${encodeURIComponent(from)}-to-${encodeURIComponent(to)}`;
  const [tripTypeState, setTripTypeState] = useState(tripType);
  const isRoundTrip = tripTypeState === "Round trip";
  const today = todayValue();
  const maxDate = maxSearchDate(today);
  const lastStripStart = addDaysValue(maxDate, -(STRIP_DAYS - 1));

  // The URL is the single source of truth for what is selected. Nothing about the selection is kept
  // in component state, so the highlighted day can never disagree with the day that was searched.
  const selectedIso = clampSearchDate(initialDate, { min: today, max: maxDate });
  const selectedReturnIso = initialReturnDate
    ? clampSearchDate(initialReturnDate, { min: selectedIso, max: maxDate })
    : null;

  // Only the first visible day of each strip is state (it moves when the arrows are used).
  const [onwardWindowStart, setOnwardWindowStart] = useState(selectedIso);
  const [returnWindowStart, setReturnWindowStart] = useState(selectedReturnIso ?? selectedIso);
  const router = useRouter();

  const keepStartInRange = (start: string, min: string) => {
    const upper = lastStripStart < min ? min : lastStripStart;
    if (start < min) return min;
    if (start > upper) return upper;
    return start;
  };
  const stripContains = (start: string, iso: string) => iso >= start && iso <= addDaysValue(start, STRIP_DAYS - 1);

  const onwardStart = keepStartInRange(
    stripContains(onwardWindowStart, selectedIso) ? onwardWindowStart : selectedIso,
    today,
  );
  const returnFocus = selectedReturnIso ?? selectedIso;
  const returnStart = keepStartInRange(
    stripContains(returnWindowStart, returnFocus) ? returnWindowStart : returnFocus,
    selectedIso,
  );

  function buildStrip(start: string, selected: string | null, min: string) {
    return Array.from({ length: STRIP_DAYS }, (_, index) => {
      const iso = addDaysValue(start, index);
      const date = dateFromIso(iso);
      return {
        iso,
        date,
        label: formatDate(date),
        isSelected: iso === selected,
        isDisabled: iso < min || iso > maxDate,
      };
    });
  }

  const dates = buildStrip(onwardStart, selectedIso, today);
  const returnDates = isRoundTrip ? buildStrip(returnStart, selectedReturnIso, selectedIso) : [];

  function updateTripType(value: "One way" | "Round trip") {
    setTripTypeState(value);
    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("onward", selectedIso);
    params.set("tripType", value);
    if (value !== "Round trip") params.delete("return");
    router.push(`/buses/${routePathSlug}?${params.toString()}`, {
      scroll: false,
    });
  }

  const selectDate = (iso: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("onward", iso);
    params.set("tripType", tripTypeState);
    params.delete("date");
    if (tripTypeState === "Round trip" && selectedReturnIso && selectedReturnIso >= iso) {
      params.set("return", selectedReturnIso);
    } else {
      params.delete("return");
    }
    router.push(`/buses/${routePathSlug}?${params.toString()}`, {
      scroll: false,
    });

    onChange?.({ onward: dateFromIso(iso), return: undefined });
  };

  const selectReturnDate = (iso: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("onward", selectedIso);
    params.set("return", iso);
    params.set("tripType", "Round trip");
    params.delete("date");
    router.push(`/buses/${routePathSlug}?${params.toString()}`, {
      scroll: false,
    });

    onChange?.({ onward: dateFromIso(selectedIso), return: dateFromIso(iso) });
  };

  const shiftOnward = (direction: -1 | 1) => {
    setOnwardWindowStart(keepStartInRange(addDaysValue(onwardStart, direction * STRIP_DAYS), today));
  };
  const shiftReturn = (direction: -1 | 1) => {
    setReturnWindowStart(keepStartInRange(addDaysValue(returnStart, direction * STRIP_DAYS), selectedIso));
  };

  const canGoEarlier = onwardStart > today;
  const canGoLater = addDaysValue(onwardStart, STRIP_DAYS - 1) < maxDate;
  const canGoEarlierReturn = returnStart > selectedIso;
  const canGoLaterReturn = addDaysValue(returnStart, STRIP_DAYS - 1) < maxDate;

  const selectedDate = dateFromIso(selectedIso);
  const selectedReturnDate = selectedReturnIso ? dateFromIso(selectedReturnIso) : undefined;
  const fareLabel = selectedFare
    ? `${selectedFare.currency === "KES" ? "KSH" : selectedFare.currency} ${(selectedFare.priceCents / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`
    : "Selected";

  return (
    <section className="w-full" aria-label={`Choose a ${service.toLowerCase()} travel date`}>
      <div className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 shadow-[0_8px_24px_-22px_rgba(15,23,42,0.3)] sm:px-4">
        <Link
          href="/"
          aria-label="Back to bus search"
          className="grid h-9 w-8 shrink-0 place-items-center text-[25px] leading-none text-[#475569] hover:text-brand"
        >
          ‹
        </Link>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand">
          <BusIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2 text-[17px] font-extrabold leading-5 text-ink-strong">
            <span className="truncate">{from}</span>
            <ArrowRightIcon className="h-4 w-4 shrink-0 text-[#94a3b8]" />
            <span className="truncate">{to}</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              role="switch"
              aria-checked={tripTypeState !== "Round trip"}
              onClick={() => updateTripType("One way")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${tripTypeState !== "Round trip" ? "bg-brand text-white" : "bg-[#f8fafc] text-[#475569] hover:bg-[#f1f5f9]"}`}
            >
              One way
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={tripTypeState === "Round trip"}
              onClick={() => updateTripType("Round trip")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${tripTypeState === "Round trip" ? "bg-brand text-white" : "bg-[#f8fafc] text-[#475569] hover:bg-[#f1f5f9]"}`}
            >
              Round trip
            </button>
          </div>
          <p className="mt-1 text-[12px] font-semibold leading-4 text-muted-txt">
            {formatDate(selectedDate)} · {tripTypeState}
            {isRoundTrip && selectedReturnDate && (
              <span className="ml-2 text-[#94a3b8]">· {formatDate(selectedReturnDate)}</span>
            )}
          </p>
        </div>
        <Link
          href="/"
          className="shrink-0 rounded-full bg-brand/[0.08] px-3 py-2 text-[12px] font-bold text-brand hover:bg-brand/[0.13]"
        >
          Edit search
        </Link>
      </div>

      <div className="mt-3 flex items-stretch gap-1 rounded-xl border border-line bg-white p-1 shadow-[0_8px_24px_-22px_rgba(15,23,42,0.3)]">
        <button
          type="button"
          aria-label="Earlier dates"
          disabled={!canGoEarlier}
          onClick={() => shiftOnward(-1)}
          className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
        >
          ←
        </button>

        <div className="grid min-w-0 flex-1 grid-cols-7">
          {dates.map(({ iso, label, isSelected, isDisabled }) => (
            <button
              key={`outbound-${iso}`}
              type="button"
              aria-pressed={isSelected}
              disabled={isDisabled}
              onClick={() => selectDate(iso)}
              className={`relative flex h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[#252a31] transition-colors disabled:cursor-not-allowed disabled:opacity-40 after:absolute after:bottom-0 after:left-4 after:right-4 after:h-[3px] after:rounded-t-full ${isSelected ? "bg-brand/[0.06] after:bg-brand" : "hover:bg-[#f8fafc] after:bg-transparent"}`}
            >
              <span className={`text-[12px] font-semibold leading-4 sm:text-[13px] ${isSelected ? "text-ink-strong" : "text-[#475569]"}`}>
                {label}
              </span>
              {isSelected ? (
                <span className="text-[13px] font-extrabold text-brand">{fareLabel}</span>
              ) : (
                <span className="text-[11px] font-medium text-[#94a3b8]">View fares</span>
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-label="Later dates"
          disabled={!canGoLater}
          onClick={() => shiftOnward(1)}
          className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
        >
          →
        </button>
      </div>

      {isRoundTrip && (
        <div className="mt-3 flex items-stretch gap-1 rounded-xl border border-line bg-white p-1 shadow-[0_8px_24px_-22px_rgba(15,23,42,0.3)]">
          <button
            type="button"
            aria-label="Earlier return dates"
            disabled={!canGoEarlierReturn}
            onClick={() => shiftReturn(-1)}
            className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
          >
            ←
          </button>

          <div className="grid min-w-0 flex-1 grid-cols-7">
            {returnDates.map(({ iso, label, isSelected, isDisabled }) => (
              <button
                key={`return-${iso}`}
                type="button"
                aria-pressed={isSelected}
                disabled={isDisabled}
                onClick={() => selectReturnDate(iso)}
                className={`relative flex h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[#252a31] transition-colors disabled:cursor-not-allowed disabled:opacity-40 after:absolute after:bottom-0 after:left-4 after:right-4 after:h-[3px] after:rounded-t-full ${isSelected ? "bg-brand/[0.06] after:bg-brand" : "hover:bg-[#f8fafc] after:bg-transparent"}`}
              >
                <span className={`text-[12px] font-semibold leading-4 sm:text-[13px] ${isSelected ? "text-ink-strong" : "text-[#475569]"}`}>
                  {label}
                </span>
                {isSelected ? (
                  <span className="text-[13px] font-extrabold text-brand">Return</span>
                ) : (
                  <span className="text-[11px] font-medium text-[#94a3b8]">View fares</span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label="Later return dates"
            disabled={!canGoLaterReturn}
            onClick={() => shiftReturn(1)}
            className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
          >
            →
          </button>
        </div>
      )}
    </section>
  );
}
