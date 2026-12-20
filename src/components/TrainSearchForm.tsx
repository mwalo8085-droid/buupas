"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { maxSearchDate, todayValue } from "@/lib/format";
import type { TrainStationOption } from "@/types/api";

export default function TrainSearchForm({
  stations,
  initialFrom,
  initialTo,
  initialDate,
}: {
  stations: TrainStationOption[];
  initialFrom: string;
  initialTo: string;
  initialDate: string;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [date, setDate] = useState(initialDate);
  const [error, setError] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!from || !to) return setError("Choose where you are travelling from and to.");
    if (from === to) return setError("Pick two different stations.");
    if (!date) return setError("Choose a travel date.");
    setError("");
    router.push(`/trains?${new URLSearchParams({ from, to, date }).toString()}`);
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const field =
    "mt-1 h-12 w-full rounded-xl border border-line bg-white px-3 text-[15px] font-bold text-ink-strong outline-none focus:border-brand";

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_200px_auto] md:items-end">
        <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-txt">
          From
          <select value={from} onChange={(event) => setFrom(event.target.value)} className={field}>
            <option value="">Select station</option>
            {stations.map((station) => (
              <option key={station.id} value={station.code}>
                {station.name} ({station.code})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={swap}
          aria-label="Swap stations"
          className="hidden h-12 w-12 rounded-xl border border-line text-[18px] text-muted-txt hover:border-brand hover:text-brand md:block"
        >
          ⇄
        </button>
        <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-txt">
          To
          <select value={to} onChange={(event) => setTo(event.target.value)} className={field}>
            <option value="">Select station</option>
            {stations.map((station) => (
              <option key={station.id} value={station.code}>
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
