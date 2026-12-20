import Link from "next/link";
import TrainHeader from "@/components/TrainHeader";
import TrainSearchForm from "@/components/TrainSearchForm";
import { clampSearchDate, formatDuration, formatMoney, formatTime } from "@/lib/format";
import { listBookableTrainRoutes, searchTrainTrips } from "@/server/services/train-trips";
import type { TrainRouteOption, TrainTripSearchResult } from "@/types/api";

export const dynamic = "force-dynamic";

type SearchParams = { from?: string; to?: string; date?: string };

export default async function TrainsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const from = params.from?.trim() ?? "";
  const to = params.to?.trim() ?? "";
  const date = clampSearchDate(params.date?.trim());

  let routes: TrainRouteOption[] = [];
  let routesFailed = false;
  try {
    routes = await listBookableTrainRoutes();
  } catch {
    routesFailed = true;
  }

  const linkTo = (route: TrainRouteOption) =>
    `/trains?${new URLSearchParams({ from: route.fromCode, to: route.toCode, date }).toString()}`;
  const fromRoutes = routes.filter((route) => route.fromCode.toUpperCase() === from.toUpperCase());

  let result: TrainTripSearchResult | null = null;
  let searchFailed = false;
  if (from && to) {
    try {
      result = await searchTrainTrips({ from, to, date, passengers: 1 });
    } catch {
      searchFailed = true;
    }
  }

  return (
    <>
      <TrainHeader />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container">
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink-strong">Book a train ticket</h1>
          <p className="mt-1 mb-5 text-[14px] font-semibold text-muted-txt">
            Choose your seat, then complete payment through WhatsApp.
          </p>

          <TrainSearchForm
            routes={routes}
            initialFrom={routes.some((route) => route.fromCode === (result?.from?.code ?? from)) ? (result?.from?.code ?? from) : ""}
            initialTo={routes.some((route) => route.toCode === (result?.to?.code ?? to) && route.fromCode === (result?.from?.code ?? from)) ? (result?.to?.code ?? to) : ""}
            initialDate={date}
          />

          <div className="mt-6 space-y-4">
            {routesFailed || searchFailed ? (
              <div className="rounded-2xl border border-line bg-white px-6 py-10 text-center text-[14px] text-muted-txt">
                We could not load train times right now. Check the date (within the next 365 days) and try again.
              </div>
            ) : !result ? (
              routes.length > 0 && (
                <div className="rounded-2xl border border-line bg-white p-5">
                  <h2 className="text-[15px] font-extrabold text-ink-strong">Routes you can book</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {routes.map((route) => (
                      <Link
                        key={`${route.fromCode}-${route.toCode}`}
                        href={linkTo(route)}
                        className="rounded-full border border-line px-3 py-1.5 text-[12px] font-bold text-[#334155] hover:border-brand hover:text-brand"
                      >
                        {route.fromName} → {route.toName} · from {formatMoney(route.fromPriceCents, route.currency)}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            ) : result.trips.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white px-6 py-8 text-center text-[14px] text-muted-txt">
                {result.from && result.to && routes.some((route) => route.fromCode === result.from!.code && route.toCode === result.to!.code) ? (
                  <p>All trains from {result.from.name} to {result.to.name} are full on this date. Try another day.</p>
                ) : (
                  <p>
                    There is no train service{result.from && result.to ? ` from ${result.from.name} to ${result.to.name}` : " for those stations"}.
                  </p>
                )}
                {fromRoutes.length > 0 && (
                  <div className="mt-4">
                    <p className="text-[12px] font-bold uppercase tracking-[0.08em]">
                      Trains from {fromRoutes[0].fromName} go to
                    </p>
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                      {fromRoutes.map((route) => (
                        <Link
                          key={route.toCode}
                          href={linkTo(route)}
                          className="rounded-full border border-line px-3 py-1.5 text-[12px] font-bold text-[#334155] hover:border-brand hover:text-brand"
                        >
                          {route.toName}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              result.trips.map((trip) => (
                <article
                  key={trip.scheduleId}
                  className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-txt">
                      {trip.operator.name}
                      {trip.train?.number ? ` · ${trip.train.number}` : ""} · {trip.trainClass}
                    </p>
                    <p className="mt-1 text-[22px] font-extrabold text-ink-strong">
                      {formatTime(trip.departureAt)} – {formatTime(trip.arrivalAt)}
                    </p>
                    <p className="mt-1 text-[13px] font-semibold text-muted-txt">
                      {trip.route.from.name} → {trip.route.to.name} · {formatDuration(trip.durationMin)} ·{" "}
                      {trip.seatsAvailable} seats left
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-2">
                    <p className="text-[22px] font-extrabold text-ink-strong">
                      {formatMoney(trip.priceCents, trip.currency)}
                      <span className="text-[12px] font-semibold text-muted-txt"> / seat</span>
                    </p>
                    <Link
                      href={`/trains/book/${encodeURIComponent(trip.scheduleId)}?date=${trip.travelDate}`}
                      className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-[13px] font-extrabold text-white transition hover:bg-brand-dark"
                    >
                      Select seats
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </main>
    </>
  );
}
