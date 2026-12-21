"use client";

import { useEffect, useMemo, useState } from "react";
import CityNameInput from "@/components/CityNameInput";
import { XIcon } from "@/components/icons";
import { busApi, errorMessage, routeApi, scheduleApi } from "@/lib/api";
import { resolveCity } from "@/lib/cities";
import { formatMoney } from "@/lib/format";
import type { AdminRoute, Bus, City, Operator, Schedule } from "@/types/api";

const NEW_ROUTE = "__new__";
const BUS_CLASSES = ["Economy", "Executive", "VIP", "Standard"];

const labelClass = "text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]";
const inputClass =
  "mt-1 block w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-semibold text-[#111827] outline-none focus:border-[#cf2264]";

/**
 * Slide-over form that lets an administrator publish a bus trip:
 * pick (or add) a route, pick the company and optional bus, then set time, price and seats.
 * A trip created here is active immediately and shows up in public bus search.
 */
export default function AdminNewTrip({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (schedule: Schedule) => void;
}) {
  const [routes, setRoutes] = useState<AdminRoute[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loadingLists, setLoadingLists] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [routeId, setRouteId] = useState("");
  const [originName, setOriginName] = useState("");
  const [destinationName, setDestinationName] = useState("");
  const [routeDuration, setRouteDuration] = useState("");
  const [routePriceKes, setRoutePriceKes] = useState("");
  const [operatorId, setOperatorId] = useState("");
  const [busId, setBusId] = useState("");
  const [departTime, setDepartTime] = useState("08:00");
  const [priceKes, setPriceKes] = useState("");
  const [seats, setSeats] = useState("44");
  const [busClass, setBusClass] = useState("Economy");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      routeApi.list({ status: "active" }),
      busApi.listOperators({ status: "active" }),
      // Buses and the city suggestions are optional: if either fails the form still works.
      busApi.listBuses({ status: "active" }).catch((): Bus[] => []),
      busApi.cities("", 500).catch((): City[] => []),
    ])
      .then(([routeList, operatorList, busList, cityList]) => {
        if (cancelled) return;
        setRoutes(routeList);
        setOperators(operatorList);
        setBuses(busList);
        setCities(cityList);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, "Could not load routes and companies."));
      })
      .finally(() => {
        if (!cancelled) setLoadingLists(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const operatorBuses = useMemo(() => buses.filter((bus) => bus.operatorId === operatorId), [buses, operatorId]);
  const selectedRoute = routes.find((route) => route.id === routeId);
  const addingRoute = routeId === NEW_ROUTE;

  function chooseRoute(value: string) {
    setRouteId(value);
    const route = routes.find((item) => item.id === value);
    // Suggest the route's usual fare; the admin can change it.
    if (route && !priceKes) setPriceKes(String(Math.round(route.basePriceCents / 100)));
  }

  function chooseBus(value: string) {
    setBusId(value);
    const bus = buses.find((item) => item.id === value);
    if (bus) setSeats(String(bus.seatCapacity));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const price = Number(priceKes);
    const seatCount = Number(seats);
    if (!routeId) return setError("Choose a route, or add a new one.");
    if (!operatorId) return setError("Choose the transport company running this trip.");
    if (!Number.isFinite(price) || price <= 0) return setError("Enter the ticket price in KES (more than 0).");
    if (!Number.isInteger(seatCount) || seatCount < 1) return setError("Enter the number of seats (at least 1).");

    setSaving(true);
    try {
      let finalRouteId = routeId;
      if (addingRoute) {
        const minutes = Number(routeDuration);
        const routePrice = Number(routePriceKes || priceKes);
        if (!originName.trim() || !destinationName.trim()) throw new Error("Enter both the origin and destination city.");
        if (originName.trim().toLowerCase() === destinationName.trim().toLowerCase()) {
          throw new Error("Origin and destination must be different cities.");
        }
        if (!Number.isInteger(minutes) || minutes < 1) throw new Error("Enter the journey time in minutes.");
        // A city typed in that does not exist yet is added first.
        const known = [...cities];
        const origin = await resolveCity(known, originName);
        if (origin.created) known.push(origin.city);
        const destination = await resolveCity(known, destinationName);
        if (destination.created) known.push(destination.city);
        if (known.length !== cities.length) setCities(known);
        if (origin.city.id === destination.city.id) throw new Error("Origin and destination must be different cities.");
        const route = await routeApi.create({
          originCityId: origin.city.id,
          destinationCityId: destination.city.id,
          durationMin: minutes,
          basePriceCents: Math.round(routePrice * 100),
        });
        finalRouteId = route.id;
      }

      const schedule = await scheduleApi.createSchedule({
        routeId: finalRouteId,
        operatorId,
        busId: busId || undefined,
        departTime,
        priceCents: Math.round(price * 100),
        busClass,
        totalSeats: seatCount,
        status: "active",
      });
      onCreated(schedule);
    } catch (err: unknown) {
      setError(errorMessage(err, "Could not create the trip."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-[#0f172a]/30" onClick={onClose}>
      <aside
        className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#cf2264]">New trip</p>
            <h2 className="mt-2 text-[24px] font-extrabold text-[#111827]">Publish a bus trip</h2>
            <p className="mt-1 text-[12px] font-medium text-[#64748b]">
              The trip runs every day at this time and appears in public search straight away.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f5f9] text-[#64748b]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="mt-7 space-y-4 text-[13px]">
            <div>
              <p className={labelClass}>Route</p>
              <select
                value={routeId}
                onChange={(event) => chooseRoute(event.target.value)}
                className={inputClass}
                disabled={loadingLists}
                required
              >
                <option value="">{loadingLists ? "Loading…" : "Select a route"}</option>
                {routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.originName} → {route.destinationName} ({formatMoney(route.basePriceCents, route.currency)})
                  </option>
                ))}
                <option value={NEW_ROUTE}>+ Add a new route…</option>
              </select>
            </div>

            {addingRoute && (
              <div className="space-y-4 rounded-xl border border-[#fbcfe0] bg-[#fff7fa] p-4">
                <p className="text-[11px] font-extrabold text-[#cf2264]">New route</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className={labelClass}>From</p>
                    <CityNameInput value={originName} onChange={setOriginName} cities={cities} className={inputClass} />
                  </div>
                  <div>
                    <p className={labelClass}>To</p>
                    <CityNameInput
                      value={destinationName}
                      onChange={setDestinationName}
                      cities={cities}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className={labelClass}>Journey time (minutes)</p>
                    <input
                      type="number"
                      min="1"
                      value={routeDuration}
                      onChange={(e) => setRouteDuration(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. 180"
                    />
                  </div>
                  <div>
                    <p className={labelClass}>Usual fare (KES)</p>
                    <input
                      type="number"
                      min="0"
                      value={routePriceKes}
                      onChange={(e) => setRoutePriceKes(e.target.value)}
                      className={inputClass}
                      placeholder="same as ticket price"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <p className={labelClass}>Transport company</p>
              <select
                value={operatorId}
                onChange={(event) => {
                  setOperatorId(event.target.value);
                  setBusId("");
                }}
                className={inputClass}
                disabled={loadingLists}
                required
              >
                <option value="">{loadingLists ? "Loading…" : "Select a company"}</option>
                {operators.map((operator) => (
                  <option key={operator.id} value={operator.id}>
                    {operator.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className={labelClass}>Bus (optional)</p>
              <select
                value={busId}
                onChange={(event) => chooseBus(event.target.value)}
                className={inputClass}
                disabled={!operatorId}
              >
                <option value="">{operatorId ? "No specific bus" : "Choose a company first"}</option>
                {operatorBuses.map((bus) => (
                  <option key={bus.id} value={bus.id}>
                    {bus.name} · {bus.registrationNumber} ({bus.seatCapacity} seats)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className={labelClass}>Departure time</p>
                <input
                  type="time"
                  value={departTime}
                  onChange={(event) => setDepartTime(event.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <p className={labelClass}>Ticket price (KES)</p>
                <input
                  type="number"
                  min="1"
                  value={priceKes}
                  onChange={(event) => setPriceKes(event.target.value)}
                  className={inputClass}
                  placeholder={selectedRoute ? String(Math.round(selectedRoute.basePriceCents / 100)) : "e.g. 1500"}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className={labelClass}>Seats</p>
                <input
                  type="number"
                  min="1"
                  value={seats}
                  onChange={(event) => setSeats(event.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <p className={labelClass}>Class</p>
                <select value={busClass} onChange={(event) => setBusClass(event.target.value)} className={inputClass}>
                  {BUS_CLASSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
                {error}
              </p>
            )}
          </div>

          <div className="mt-8 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-[#e2e8f0] px-4 py-2 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || loadingLists}
              className="flex-1 rounded-lg bg-[#cf2264] px-4 py-2 text-[12px] font-extrabold text-white hover:bg-[#b81d58] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Publishing…" : "Publish trip"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
