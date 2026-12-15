"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, BusIcon } from "@/components/icons";
import { todayValue } from "@/lib/format";

export interface DateSelectorProps {
  from?: string;
  to?: string;
  initialDate?: string;
  initialReturnDate?: string;
  tripType?: string;
  service?: string;
  selectedFare?: { priceCents: number; currency: string };
  onChange?: (dates: { onward: Date; return?: Date }) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseLocalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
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
  onChange,
}: DateSelectorProps) {
  const [tripTypeState, setTripTypeState] = useState(tripType);
  const isRoundTrip = tripTypeState === "Round trip";
  const initial = useMemo(() => parseLocalDate(initialDate), [initialDate]);
  const initialReturn = useMemo(
    () => (initialReturnDate ? parseLocalDate(initialReturnDate) : null),
    [initialReturnDate],
  );
  const [startOffset, setStartOffset] = useState(0);
  const [selectedOffset, setSelectedOffset] = useState(0);
  const [selectedReturnOffset, setSelectedReturnOffset] = useState(0);
  const router = useRouter();

  function updateTripType(value: "One way" | "Round trip") {
    setTripTypeState(value);
    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("tripType", value);
    if (value !== "Round trip") params.delete("return");
    router.push(`/buses/${encodeURIComponent(from)}-to-${encodeURIComponent(to)}?${params.toString()}`, {
      scroll: false,
    });
  }

  const dates = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date(initial.getTime() + (startOffset + index) * DAY_MS);
        return {
          date,
          offset: startOffset + index,
          label: formatDate(date),
          isSelected: selectedOffset === startOffset + index,
        };
      }),
    [initial, selectedOffset, startOffset],
  );

  const returnDates = useMemo(() => {
    if (!isRoundTrip) return [];
    const base = initialReturn ?? initial;
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(base.getTime() + (startOffset + index) * DAY_MS);
      return {
        date,
        offset: startOffset + index,
        label: formatDate(date),
        isSelected: selectedReturnOffset === startOffset + index,
      };
    });
  }, [initial, initialReturn, isRoundTrip, selectedReturnOffset, startOffset]);

  const selectDate = (date: Date, offset: number) => {
    setSelectedOffset(offset);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const onward = `${year}-${month}-${day}`;

    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("onward", onward);
    params.set("tripType", tripTypeState);
    if (tripTypeState === "Round trip") {
      const ret = returnDates.find((item) => item.isSelected);
      if (ret) params.set("return", formatISO(ret.date));
      else params.delete("return");
    } else {
      params.delete("return");
    }
    router.push(`/buses/${encodeURIComponent(from)}-to-${encodeURIComponent(to)}?${params.toString()}`, {
      scroll: false,
    });

    onChange?.({ onward: date, return: undefined });
  };

  const selectReturnDate = (date: Date, offset: number) => {
    setSelectedReturnOffset(offset);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const ret = `${year}-${month}-${day}`;

    const params = new URLSearchParams(window.location.search);
    params.set("fromCityName", from);
    params.set("toCityName", to);
    params.set("onward", formatISO(dates.find((item) => item.isSelected)?.date ?? initial));
    params.set("return", ret);
    params.set("tripType", "Round trip");
    router.push(`/buses/${encodeURIComponent(from)}-to-${encodeURIComponent(to)}?${params.toString()}`, {
      scroll: false,
    });

    onChange?.({ onward: dates.find((item) => item.isSelected)?.date ?? initial, return: date });
  };

  const shiftDates = (direction: -1 | 1) => {
    setStartOffset((current) => Math.max(0, current + direction));
  };

  const selectedDate = dates.find((item) => item.isSelected)?.date ?? initial;
  const selectedReturnDate = returnDates.find((item) => item.isSelected)?.date;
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
          <h2 className="flex min-w-0 items-center gap-2 text-[17px] font-extrabold leading-5 text-ink-strong">
            <span className="truncate">{from}</span>
            <ArrowRightIcon className="h-4 w-4 shrink-0 text-[#94a3b8]" />
            <span className="truncate">{to}</span>
          </h2>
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
          disabled={startOffset === 0}
          onClick={() => shiftDates(-1)}
          className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
        >
          ←
        </button>

        <div className="grid min-w-0 flex-1 grid-cols-7">
          {dates.map(({ date, offset, label, isSelected }) => (
            <button
              key={`outbound-${date.toISOString()}-${offset}`}
              type="button"
              aria-pressed={isSelected}
              onClick={() => selectDate(date, offset)}
              className={`relative flex h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[#252a31] transition-colors after:absolute after:bottom-0 after:left-4 after:right-4 after:h-[3px] after:rounded-t-full ${isSelected ? "bg-brand/[0.06] after:bg-brand" : "hover:bg-[#f8fafc] after:bg-transparent"}`}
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
          onClick={() => shiftDates(1)}
          className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand"
        >
          →
        </button>
      </div>

      {isRoundTrip && (
        <div className="mt-3 flex items-stretch gap-1 rounded-xl border border-line bg-white p-1 shadow-[0_8px_24px_-22px_rgba(15,23,42,0.3)]">
          <button
            type="button"
            aria-label="Earlier return dates"
            disabled={startOffset === 0}
            onClick={() => shiftDates(-1)}
            className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand disabled:cursor-default disabled:text-[#cbd5e1]"
          >
            ←
          </button>

          <div className="grid min-w-0 flex-1 grid-cols-7">
            {returnDates.map(({ date, offset, label, isSelected }) => (
              <button
                key={`return-${date.toISOString()}-${offset}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectReturnDate(date, offset)}
                className={`relative flex h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-[#252a31] transition-colors after:absolute after:bottom-0 after:left-4 after:right-4 after:h-[3px] after:rounded-t-full ${isSelected ? "bg-brand/[0.06] after:bg-brand" : "hover:bg-[#f8fafc] after:bg-transparent"}`}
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
            onClick={() => shiftDates(1)}
            className="grid h-[62px] w-9 flex-none place-items-center rounded-lg text-[18px] text-brand"
          >
            →
          </button>
        </div>
      )}
    </section>
  );
}

function formatISO(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
