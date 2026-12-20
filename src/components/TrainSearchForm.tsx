"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { maxSearchDate, todayValue } from "@/lib/format";
import type { TrainRouteOption } from "@/types/api";

/**
 * Like the bus search: the "To" list only holds stations that a train runs to from the chosen
 * "From" station, so every combination a customer can pick has trains.
 */
export default function TrainSearchForm({
  routes,
  initialFrom,
  initialTo,
  initialDate,
}: {
  routes: TrainRouteOption[];
  initialFrom: string;
  initialTo: string;
  initialDate: string;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [date, setDate] = useState(initialDate);
  const [error, setError] = useState("");

  const origins = useMemo(() => {
    const seen = new Map<string, string>();
    for (const route of routes) seen.set(route.fromCode, route.fromName);
    return [...seen].map(([code, name]) => ({ code, name }));
  }, [routes]);

  const destinations = useMemo(
    () => routes.filter((route) => route.fromCode === from).map((route) => ({ code: route.toCode, name: route.toName })),
    [routes, from],
  );

  const canSwap = Boolean(from && to && routes.some((route) => route.fromCode === to && route.toCode === from));

  const chooseFrom = (code: string) => {
    setFrom(code);
    setError("");
    const options = routes.filter((route) => route.fromCode === code);
    // Keep the destination if it is still reachable; otherwise pick the only choice or clear it.
    if (options.some((route) => route.toCode === to)) return;
    setTo(options.length === 1 ? options[0].toCode : "");
  };

  const swap = () => {
    if (!canSwap) return;
    setFrom(to);
    setTo(from);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!from) return setError("Choose where you are travelling from.");
    if (!to) return setError("Choose where you are travelling to.");
    if (!date) return setError("Choose a travel date.");
    setError("");
    router.push(`/trains?${new URLSearchParams({ from, to, date }).toString()}`);
  };

  const field =
    "mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-[15px] font-bold text-ink-strong outline-none focus:border-brand disabled:bg-[#f8fafc] disabled:text-[#94a3b8]";

  if (routes.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-[14px] font-semibold text-muted-txt">
        No train services are on sale yet. Please check back soon.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_200px_auto] md:items-end">
        <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-txt">
          From
          <select value={from} onChange={(event) => chooseFrom(event.target.value)} className={field}>
            <option value="">Select departure station</option>
            {origins.map((station) => (
              <option key={station.code} value={station.code}>
                {station.name} ({station.code})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={swap}
          disabled={!canSwap}
          aria-label="Swap stations"
          className="hidden h-12 w-12 rounded-xl border border-line text-[18px] text-muted-txt hover:border-brand hover:text-brand disabled:opacity-40 disabled:hover:border-line disabled:hover:text-muted-txt md:block"
        >
          ⇄
        </button>
        <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-txt">
          To
          <select
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setError("");
            }}
            disabled={!from}
            className={field}
          >
            <option value="">{from ? "Select destination" : "Choose departure first"}</option>
            {destinations.map((station) => (
              <option key={station.code} value={station.code}>
                {station.name} ({station.code})
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-txt">
          Date
          <input
            type="date"
            value={date}
            min={todayValue()}
            max={maxSearchDate()}
            onChange={(event) => setDate(event.target.value)}
            className={field}
          />
        </label>
        <button
          type="submit"
          className="h-12 rounded-xl bg-brand px-6 text-[14px] font-extrabold text-white transition hover:bg-brand-dark"
        >
          Search trains
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
          {error}
        </p>
      )}
    </form>
  );
}
