"use client";

import { useEffect, useMemo, useState } from "react";
import { XIcon } from "@/components/icons";
import { busApi, errorMessage, trainApi } from "@/lib/api";
import type { Operator, Train, TrainRoute, TrainSchedule } from "@/types/api";

const CLASSES = ["economy", "first class", "business", "premium"];

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const input =
  "mt-1 h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#111827] outline-none focus:border-[#cf2264] disabled:bg-[#f8fafc] disabled:text-[#94a3b8]";
const label = "block text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]";

/** Create (schedule = null) or edit one train schedule. A schedule is one daily departure. */
export default function AdminTrainScheduleForm({
  schedule,
  onSaved,
  onDeleted,
  onClose,
}: {
  schedule: TrainSchedule | null;
  onSaved: (schedule: TrainSchedule) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const editing = schedule !== null;
  const [routes, setRoutes] = useState<TrainRoute[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [trains, setTrains] = useState<Train[]>([]);
  const [loadingLists, setLoadingLists] = useState(true);

  const [routeId, setRouteId] = useState(schedule?.routeId ?? "");
  const [operatorId, setOperatorId] = useState(schedule?.operatorId ?? "");
  const [trainId, setTrainId] = useState(schedule?.trainId ?? "");
  const [departTime, setDepartTime] = useState(schedule?.departTime ?? "08:00");
  const [arrivalTime, setArrivalTime] = useState(schedule?.arrivalTime ?? "");
  const [arrivalTouched, setArrivalTouched] = useState(editing);
  const [durationMin, setDurationMin] = useState(schedule ? String(schedule.durationMin) : "");
  const [fare, setFare] = useState(schedule ? String(Math.round(schedule.priceCents / 100)) : "");
  const [trainClass, setTrainClass] = useState(schedule?.trainClass ?? "economy");
  const [totalSeats, setTotalSeats] = useState(schedule ? String(schedule.totalSeats) : "");
  const [status, setStatus] = useState<string>(schedule?.status ?? "active");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([trainApi.listRoutes(), busApi.listOperators({ status: "active" }), trainApi.listTrains()])
      .then(([routeList, operatorList, trainList]) => {
        if (cancelled) return;
        setRoutes(routeList.filter((route) => route.status === "active" || route.id === schedule?.routeId));
        setOperators(operatorList);
        setTrains(trainList.filter((train) => train.status === "active" || train.id === schedule?.trainId));
      })
      .catch((cause) => {
        if (!cancelled) setError(errorMessage(cause, "Could not load routes, operators and trains."));
      })
      .finally(() => {
        if (!cancelled) setLoadingLists(false);
      });
    return () => {
      cancelled = true;
    };
  }, [schedule?.routeId, schedule?.trainId]);

  const route = useMemo(() => routes.find((item) => item.id === routeId), [routes, routeId]);
  const operatorTrains = useMemo(
    () => trains.filter((train) => !operatorId || train.operatorId === operatorId),
    [trains, operatorId],
  );

  const syncArrival = (depart: string, duration: string) => {
    if (arrivalTouched) return;
    const minutes = Number(duration);
    if (depart && Number.isFinite(minutes) && minutes > 0) setArrivalTime(addMinutes(depart, minutes));
  };

  const chooseRoute = (id: string) => {
    setRouteId(id);
    const picked = routes.find((item) => item.id === id);
    if (!picked || editing) return;
    setDurationMin(String(picked.durationMin));
    setFare(String(Math.round(picked.basePriceCents / 100)));
    syncArrival(departTime, String(picked.durationMin));
  };

  const chooseTrain = (id: string) => {
    setTrainId(id);
    const picked = trains.find((item) => item.id === id);
    if (picked) {
      setTotalSeats(String(picked.seatCapacity));
      if (!editing && picked.operatorId) setOperatorId(picked.operatorId);
    }
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const minutes = Number(durationMin);
    const seats = Number(totalSeats);
    const fareKes = Number(fare);
    if (!editing && !routeId) return setError("Choose a route.");
    if (!operatorId) return setError("Choose an operator.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(departTime)) return setError("Enter a departure time.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime)) return setError("Enter an arrival time.");
    if (!Number.isInteger(minutes) || minutes < 1) return setError("Enter the journey time in minutes.");
    if (!Number.isFinite(fareKes) || fareKes < 0 || fare.trim() === "") return setError("Enter the fare in KES.");
    if (!Number.isInteger(seats) || seats < 1) return setError("Enter how many seats the train has.");

    setSaving(true);
    setError("");
    try {
      const body = {
        operatorId,
        trainId: trainId || undefined,
        departTime,
        arrivalTime,
        durationMin: minutes,
        priceCents: Math.round(fareKes * 100),
        currency: "KES",
        trainClass: trainClass.trim() || "economy",
        totalSeats: seats,
        status,
      };
      const saved = editing
        ? await trainApi.updateSchedule(schedule.id, body)
        : await trainApi.createSchedule({ routeId, ...body });
      onSaved(saved);
    } catch (cause) {
      setError(errorMessage(cause, "The schedule could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!schedule || saving) return;
    if (!window.confirm("Delete this schedule? This cannot be undone.")) return;
    setSaving(true);
    setError("");
    try {
      await trainApi.deleteSchedule(schedule.id);
      onDeleted(schedule.id);
    } catch (cause) {
      setError(errorMessage(cause, "The schedule could not be deleted."));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={onClose}>
      <aside
        className="h-full w-full max-w-[480px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">
              {editing ? "Edit train schedule" : "New train schedule"}
            </p>
            <h2 className="mt-1 text-[20px] font-extrabold text-[#111827]">
              {editing ? schedule.routeName : "Put a train on sale"}
            </h2>
            <p className="mt-1 text-[12px] font-semibold text-[#64748b]">
              One schedule is one departure that runs every day.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={save} className="space-y-4">
          <label className={label}>
            Route
            <select value={routeId} onChange={(event) => chooseRoute(event.target.value)} disabled={editing || loadingLists} className={input}>
              <option value="">{loadingLists ? "Loading…" : "Select route"}</option>
              {routes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.originName} → {item.destinationName}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Operator
              <select value={operatorId} onChange={(event) => setOperatorId(event.target.value)} disabled={loadingLists} className={input}>
                <option value="">Select operator</option>
                {operators.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Train (optional)
              <select value={trainId} onChange={(event) => chooseTrain(event.target.value)} disabled={loadingLists} className={input}>
                <option value="">No specific train</option>
                {operatorTrains.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.trainNumber} · {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className={label}>
              Departs
              <input
                type="time"
                value={departTime}
                onChange={(event) => {
                  setDepartTime(event.target.value);
                  syncArrival(event.target.value, durationMin);
                }}
                className={input}
              />
            </label>
            <label className={label}>
              Journey (min)
              <input
                type="number"
                min={1}
                value={durationMin}
                onChange={(event) => {
                  setDurationMin(event.target.value);
                  syncArrival(departTime, event.target.value);
                }}
                className={input}
              />
            </label>
            <label className={label}>
              Arrives
              <input
                type="time"
                value={arrivalTime}
                onChange={(event) => {
                  setArrivalTouched(true);
                  setArrivalTime(event.target.value);
                }}
                className={input}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className={label}>
              Fare per seat (KES)
              <input type="number" min={0} value={fare} onChange={(event) => setFare(event.target.value)} className={input} />
            </label>
            <label className={label}>
              Seats
              <input type="number" min={1} value={totalSeats} onChange={(event) => setTotalSeats(event.target.value)} className={input} />
            </label>
            <label className={label}>
              Class
              <input list="train-classes" value={trainClass} onChange={(event) => setTrainClass(event.target.value)} className={input} />
              <datalist id="train-classes">
                {CLASSES.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
          </div>

          <label className={label}>
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className={input}>
              <option value="active">Active (on sale to customers)</option>
              <option value="inactive">Inactive (hidden)</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>

          {route && !editing && (
            <p className="rounded-xl bg-[#f8fafc] px-3 py-2 text-[12px] font-semibold text-[#64748b]">
              Journey time and fare were filled in from the route ({route.durationMin} min, KES{" "}
              {Math.round(route.basePriceCents / 100).toLocaleString("en-KE")}). Change them if this train differs.
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving || loadingLists}
              className="h-11 flex-1 rounded-xl bg-[#cf2264] text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:cursor-not-allowed disabled:bg-[#f2a9c3]"
            >
              {saving ? "Saving…" : editing ? "Save changes" : "Create schedule"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            {editing && (
              <button
                type="button"
                onClick={remove}
                disabled={saving}
                className="h-11 rounded-xl border border-[#fee2e2] px-4 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]"
              >
                Delete
              </button>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}
