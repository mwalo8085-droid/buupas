"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminSeatApi, errorMessage } from "@/lib/api";
import { formatDate, todayValue } from "@/lib/format";
import type { AdminSeatMap, SeatState } from "@/types/api";

const SEAT_STYLES: Record<SeatState | "draft", string> = {
  available: "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#cf2264] hover:text-[#cf2264]",
  draft: "border-[#7c3aed] bg-[#7c3aed] text-white",
  blocked: "border-[#7c3aed] bg-[#7c3aed] text-white",
  booked: "cursor-not-allowed border-[#cbd5e1] bg-[#cbd5e1] text-[#64748b]",
  held: "cursor-not-allowed border-[#fcd34d] bg-[#fef3c7] text-[#b45309]",
};

export default function AdminSeatManager({ scheduleId }: { scheduleId: string }) {
  const [date, setDate] = useState(todayValue());
  const [seatMap, setSeatMap] = useState<AdminSeatMap | null>(null);
  const [draft, setDraft] = useState<Set<number>>(new Set());
  const [percent, setPercent] = useState("60");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const adopt = useCallback((map: AdminSeatMap) => {
    setSeatMap(map);
    setDraft(new Set(map.seats.filter((seat) => seat.state === "blocked").map((seat) => seat.seatNumber)));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    adminSeatApi
      .get(scheduleId, date, controller.signal)
      .then((map) => {
        if (!controller.signal.aborted) adopt(map);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(errorMessage(cause, "Could not load the seats."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [scheduleId, date, adopt]);

  const savedBlocked = useMemo(
    () => new Set(seatMap?.seats.filter((seat) => seat.state === "blocked").map((seat) => seat.seatNumber) ?? []),
    [seatMap],
  );
  const dirty = draft.size !== savedBlocked.size || [...draft].some((seat) => !savedBlocked.has(seat));

  const run = async (action: () => Promise<AdminSeatMap>, success: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      adopt(await action());
      setNotice(success);
    } catch (cause) {
      setError(errorMessage(cause, "That change could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (seatNumber: number, state: SeatState) => {
    if (state === "booked" || state === "held") return;
    setNotice("");
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(seatNumber)) next.delete(seatNumber);
      else next.add(seatNumber);
      return next;
    });
  };

  const renderSeat = (seatNumber: number) => {
    const seat = seatMap?.seats[seatNumber - 1];
    if (!seat) return <span key={`empty-${seatNumber}`} />;
    const isDraft = draft.has(seatNumber);
    const style = isDraft ? SEAT_STYLES.draft : SEAT_STYLES[seat.state === "blocked" ? "available" : seat.state];
    return (
      <button
        key={seatNumber}
        type="button"
        onClick={() => toggle(seatNumber, seat.state)}
        disabled={seat.state === "booked" || seat.state === "held"}
        aria-pressed={isDraft}
        aria-label={`Seat ${seatNumber}, ${isDraft ? "blocked" : seat.state}`}
        className={`grid h-10 place-items-center rounded-[7px_7px_5px_5px] border text-[12px] font-bold transition ${style}`}
      >
        {seatNumber}
      </button>
    );
  };

  const summary = seatMap?.summary;
  const percentNumber = Number(percent);
  const percentValid = percent.trim() !== "" && Number.isFinite(percentNumber) && percentNumber >= 0 && percentNumber <= 100;

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="text-[16px] font-extrabold text-[#111827]">Seat availability</h2>
          <p className="mt-1 max-w-xl text-[12px] text-[#94a3b8]">
            Mark seats as occupied for a date, either by clicking them or by filling the bus to a percentage.
            Blocked seats disappear from the customer seat map and the seats-available count.
          </p>
        </div>
        <label className="text-[11px] font-bold text-[#64748b]">
          Travel date
          <input
            type="date"
            value={date}
            min={todayValue()}
            onChange={(event) => {
              if (!event.target.value) return;
              setLoading(true);
              setError("");
              setNotice("");
              setDate(event.target.value);
            }}
            className="mt-1 block h-10 rounded-xl border border-[#e2e8f0] px-3 text-[13px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]"
          />
        </label>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        <div>
          {loading ? (
            <p className="rounded-xl bg-[#f8fafc] px-4 py-12 text-center text-[13px] text-[#94a3b8]">Loading seats…</p>
          ) : seatMap ? (
            <div className="mx-auto max-w-[320px] space-y-2">
              <div className="mb-3 flex justify-center" aria-hidden="true">
                <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#94a3b8] text-[18px] leading-none text-[#64748b]">
                  ◉
                </span>
              </div>
              {Array.from({ length: Math.ceil(seatMap.totalSeats / 4) }, (_, row) => (
                <div key={row} className="grid grid-cols-[repeat(2,minmax(0,1fr))_18px_repeat(2,minmax(0,1fr))] gap-2">
                  {renderSeat(row * 4 + 1)}
                  {renderSeat(row * 4 + 2)}
                  <span aria-hidden="true" />
                  {renderSeat(row * 4 + 3)}
                  {renderSeat(row * 4 + 4)}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          {summary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Occupied", `${summary.occupied} (${summary.occupiedPercent}%)`],
                ["Blocked by admin", String(draft.size)],
                ["Customer bookings", String(summary.booked + summary.held)],
                ["Still available", String(Math.max(0, summary.available + savedBlocked.size - draft.size))],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-[#e2e8f0] p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]">{label}</p>
                  <p className="mt-1 text-[16px] font-extrabold text-[#111827]">{value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-[#64748b]">
            <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] border border-[#e2e8f0] bg-white" /> Available</span>
            <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] bg-[#7c3aed]" /> Blocked by admin</span>
            <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] bg-[#cbd5e1]" /> Booked by customer</span>
            <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] border border-[#fcd34d] bg-[#fef3c7]" /> Awaiting payment</span>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] p-4">
            <p className="text-[12px] font-extrabold text-[#111827]">Choose seats yourself</p>
            <p className="mt-1 text-[12px] text-[#94a3b8]">Click seats to block or release them, then save.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!dirty || busy || loading}
                onClick={() => run(() => adminSeatApi.setBlocked(scheduleId, date, [...draft].sort((a, b) => a - b)), "Seats saved.")}
                className="h-10 rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[#f2a9c3]"
              >
                {busy ? "Saving…" : "Save seat changes"}
              </button>
              <button
                type="button"
                disabled={!dirty || busy}
                onClick={() => seatMap && adopt(seatMap)}
                className="h-10 rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#64748b] disabled:opacity-50"
              >
                Undo
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] p-4">
            <p className="text-[12px] font-extrabold text-[#111827]">Fill by percentage</p>
            <p className="mt-1 text-[12px] text-[#94a3b8]">
              Seats are picked at random but spread evenly from front to back. Seats customers have already
              booked count toward the target, and any earlier blocks are replaced.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={percent}
                  onChange={(event) => setPercent(event.target.value)}
                  aria-label="Percentage of seats to occupy"
                  className="h-10 w-28 rounded-xl border border-[#e2e8f0] pl-3 pr-8 text-[13px] font-semibold outline-none focus:border-[#cf2264]"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#94a3b8]">%</span>
              </div>
              <button
                type="button"
                disabled={!percentValid || busy || loading}
                onClick={() => run(() => adminSeatApi.fillPercent(scheduleId, date, percentNumber), `Bus filled to about ${percentNumber}%.`)}
                className="h-10 rounded-xl bg-[#111827] px-4 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Fill randomly
              </button>
              <button
                type="button"
                disabled={busy || loading || savedBlocked.size === 0}
                onClick={() => run(() => adminSeatApi.clear(scheduleId, date), "All admin blocks released.")}
                className="h-10 rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#b91c1c] disabled:opacity-50"
              >
                Release all blocked seats
              </button>
            </div>
          </div>

          {error && <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-[#f0fdf4] px-3 py-2 text-[12px] font-semibold text-[#15803d]">{notice} ({formatDate(date)})</p>}
        </div>
      </div>
    </section>
  );
}
