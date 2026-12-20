"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminSeatApi, errorMessage } from "@/lib/api";
import type { AdminSeatMap } from "@/types/api";

/**
 * Blocks seats on one bus schedule. Schedules run daily, so blocked seats are taken on every
 * travel date: customers see them as sold and cannot book them.
 */
export default function AdminSeatManager({
  scheduleId,
  onChange,
}: {
  scheduleId: string;
  /** Called with the saved number of blocked seats after every successful change. */
  onChange?: (blockedCount: number) => void;
}) {
  const [seatMap, setSeatMap] = useState<AdminSeatMap | null>(null);
  const [draft, setDraft] = useState<Set<number>>(new Set());
  const [percent, setPercent] = useState("50");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const adopt = useCallback((map: AdminSeatMap) => {
    setSeatMap(map);
    setDraft(new Set(map.seats.filter((seat) => seat.blocked).map((seat) => seat.seatNumber)));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    adminSeatApi
      .get(scheduleId, controller.signal)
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
  }, [scheduleId, adopt]);

  const saved = useMemo(
    () => new Set(seatMap?.seats.filter((seat) => seat.blocked).map((seat) => seat.seatNumber) ?? []),
    [seatMap],
  );
  const dirty = draft.size !== saved.size || [...draft].some((seat) => !saved.has(seat));

  const run = async (action: () => Promise<AdminSeatMap>, success: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const map = await action();
      adopt(map);
      onChange?.(map.blockedCount);
      setNotice(success);
    } catch (cause) {
      setError(errorMessage(cause, "That change could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (seatNumber: number) => {
    setNotice("");
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(seatNumber)) next.delete(seatNumber);
      else next.add(seatNumber);
      return next;
    });
  };

  const renderSeat = (seatNumber: number) => {
    if (!seatMap || seatNumber > seatMap.totalSeats) return <span key={`empty-${seatNumber}`} />;
    const blocked = draft.has(seatNumber);
    return (
      <button
        key={seatNumber}
        type="button"
        onClick={() => toggle(seatNumber)}
        aria-pressed={blocked}
        aria-label={`Seat ${seatNumber}, ${blocked ? "blocked" : "open for booking"}`}
        className={`grid h-10 place-items-center rounded-[7px_7px_5px_5px] border text-[12px] font-bold transition ${
          blocked
            ? "border-[#7c3aed] bg-[#7c3aed] text-white"
            : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#cf2264] hover:text-[#cf2264]"
        }`}
      >
        {seatNumber}
      </button>
    );
  };

  const percentNumber = Number(percent);
  const percentValid = percent.trim() !== "" && Number.isFinite(percentNumber) && percentNumber >= 0 && percentNumber <= 100;
  const draftPercent = seatMap?.totalSeats ? Math.round((draft.size / seatMap.totalSeats) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Total seats", String(seatMap?.totalSeats ?? "—")],
          ["Blocked daily", loading ? "—" : `${draft.size} (${draftPercent}%)`],
          ["Open to customers", loading || !seatMap ? "—" : String(seatMap.totalSeats - draft.size)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-[#e2e8f0] p-3">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]">{label}</p>
            <p className="mt-1 text-[16px] font-extrabold text-[#111827]">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#e2e8f0] p-4">
        <p className="text-[12px] font-extrabold text-[#111827]">Fill by percentage</p>
        <p className="mt-1 text-[12px] text-[#94a3b8]">
          Blocks that share of the bus at random, spread evenly from front to back. Replaces any seats
          blocked before.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              type="number"
              min={0}
              max={100}
              value={percent}
              onChange={(event) => setPercent(event.target.value)}
              aria-label="Percentage of seats to block"
              className="h-10 w-28 rounded-xl border border-[#e2e8f0] pl-3 pr-8 text-[13px] font-semibold outline-none focus:border-[#cf2264]"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#94a3b8]">%</span>
          </div>
          <button
            type="button"
            disabled={!percentValid || busy || loading}
            onClick={() => run(() => adminSeatApi.fillPercent(scheduleId, percentNumber), `Blocked about ${percentNumber}% of the seats.`)}
            className="h-10 rounded-xl bg-[#111827] px-4 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Fill randomly
          </button>
          <button
            type="button"
            disabled={busy || loading || saved.size === 0}
            onClick={() => run(() => adminSeatApi.clear(scheduleId), "All blocked seats released.")}
            className="h-10 rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#b91c1c] disabled:opacity-50"
          >
            Release all
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#e2e8f0] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-extrabold text-[#111827]">Or choose seats yourself</p>
            <p className="mt-1 text-[12px] text-[#94a3b8]">Click a seat to block or release it, then save.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!dirty || busy || loading}
              onClick={() => run(() => adminSeatApi.setBlocked(scheduleId, [...draft].sort((a, b) => a - b)), "Seats saved.")}
              className="h-10 rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[#f2a9c3]"
            >
              {busy ? "Saving…" : "Save seats"}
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

        <div className="mt-3 flex gap-4 text-[11px] font-semibold text-[#64748b]">
          <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] border border-[#e2e8f0] bg-white" /> Open</span>
          <span className="flex items-center gap-1.5"><i className="h-4 w-5 rounded-[5px_5px_3px_3px] bg-[#7c3aed]" /> Blocked</span>
        </div>

        <div className="mt-4">
          {loading ? (
            <p className="rounded-xl bg-[#f8fafc] px-4 py-10 text-center text-[13px] text-[#94a3b8]">Loading seats…</p>
          ) : seatMap ? (
            <div className="mx-auto max-w-[320px] space-y-2">
              <div className="mb-3 flex justify-center" aria-hidden="true">
                <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#94a3b8] text-[18px] leading-none text-[#64748b]">◉</span>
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
      </div>

      {error && <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-[#f0fdf4] px-3 py-2 text-[12px] font-semibold text-[#15803d]">{notice}</p>}
    </div>
  );
}
