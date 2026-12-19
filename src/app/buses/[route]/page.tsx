import type { Metadata } from "next";
import BusSearchResults from "@/components/BusSearchResults";
import RouteSeoContent from "@/components/RouteSeoContent";
import BusSearchSummary from "@/components/BusSearchSummary";
import DateSelector from "@/components/DateSelector";
import ScrollHeader from "@/components/ScrollHeader";
import type { AvailableBusTrip } from "@/components/AvailableBusCard";
import { connection } from "next/server";
import { ApiError } from "@/server/http";
import { resolveCity, searchTrips } from "@/server/services/bus";
import {
  getSeoRoute,
  listRouteOperators,
  listRoutesFromCity,
  type SeoOperator,
  type SeoRoute,
} from "@/server/services/seo";
import { clampSearchDate } from "@/lib/format";
import { routeDescription, routeTitle } from "@/lib/seo-copy";
import { absoluteUrl, parseRouteSlug, routePath } from "@/lib/site";

interface RouteSearchProps {
  params: Promise<{ route: string }>;
  searchParams: Promise<{
    fromCityName?: string;
    toCityName?: string;
    onward?: string;
    return?: string;
    tripType?: string;
  }>;
}

type RouteSeo = {
  route: SeoRoute;
  operators: SeoOperator[];
  related: SeoRoute[];
};

/**
 * Looks the URL's two cities up in the database. Returns null when the URL is not a real,
 * bookable route, so those URLs never get promoted to Google.
 */
async function loadRouteSeo(routeParam: string): Promise<RouteSeo | null> {
  const parsed = parseRouteSlug(routeParam);
  if (!parsed) return null;
  try {
    const [origin, destination] = await Promise.all([resolveCity(parsed.from), resolveCity(parsed.to)]);
    if (!origin || !destination) return null;
    const route = await getSeoRoute(origin.id, destination.id);
    if (!route) return null;
    const [operators, fromOrigin] = await Promise.all([
      listRouteOperators(origin.id, destination.id),
      listRoutesFromCity(origin.id, 9),
    ]);
    const related = fromOrigin.filter((item) => item.destinationId !== destination.id).slice(0, 8);
    return { route, operators, related };
  } catch (error) {
    // SEO data must never break booking: fall back to the plain search page.
    console.error("bus route page: could not load SEO data", error);
    return null;
  }
}

export async function generateMetadata({ params }: Pick<RouteSearchProps, "params">): Promise<Metadata> {
  const { route: routeParam } = await params;
  const seo = await loadRouteSeo(routeParam);

  // Not a real route (typo, retired route, stale link): keep the page usable but out of the index.
  if (!seo) {
    return { title: "Bus tickets", robots: { index: false, follow: true } };
  }

  const title = routeTitle(seo.route);
  const description = routeDescription({ ...seo.route, operatorCount: seo.operators.length });
  // Always canonicalise to the clean city-id URL. The same page is reachable with names,
  // dates and passenger counts in the query string; those must all point back here.
  const canonical = absoluteUrl(routePath(seo.route.originId, seo.route.destinationId));

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: "website" },
    twitter: { title, description },
  };
}

export default async function PublicBusSearchPage({ params, searchParams }: RouteSearchProps) {
  // The inventory is stored in Postgres and can change when seats are held or
  // released. Keep this route request-time rendered so every search reads the
  // current backend state instead of a prerendered result.
  await connection();

  const routeParams = await params;
  const query = await searchParams;
  const routeParts = routeParams.route.split("-to-");
  const seo = await loadRouteSeo(routeParams.route);

  const routeFrom = routeParts[0] ? decodeURIComponent(routeParts[0]) : "Nairobi";
  const routeTo = routeParts[1] ? decodeURIComponent(routeParts[1]) : "Nakuru";
  const from = query.fromCityName?.trim() || routeFrom;
  const to = query.toCityName?.trim() || routeTo;
  // Dates from the URL can be stale (old tab, bookmark, visitor in another timezone). Move them into the
  // range the API accepts instead of showing an error page.
  const onwardDate = clampSearchDate(query.onward);
  const returnDate = query.return?.trim()
    ? clampSearchDate(query.return, { min: onwardDate })
    : undefined;
  const tripType = query.tripType?.trim() || "One way";

  let outboundTrips: AvailableBusTrip[] = [];
  let returnTrips: AvailableBusTrip[] = [];
  let lookupError = "";

  try {
    outboundTrips = (await searchTrips({ from, to, date: onwardDate, passengers: 1 })).trips;
  } catch (error) {
    lookupError =
      error instanceof ApiError && error.status === 400
        ? error.message
        : "We could not load buses right now. Please try again.";
  }

  if (tripType === "Round trip" && returnDate) {
    try {
      returnTrips = (await searchTrips({ from: to, to: from, date: returnDate, passengers: 1 })).trips;
    } catch {
      // Return lookup failed; continue with outbound only.
    }
  }

  const cheapestTrip = outboundTrips.reduce<AvailableBusTrip | undefined>(
    (cheapest, trip) => (!cheapest || trip.priceCents < cheapest.priceCents ? trip : cheapest),
    undefined,
  );

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-0">
        <div className="bp-container">
          <DateSelector
            from={from}
            to={to}
            initialDate={onwardDate}
            initialReturnDate={returnDate}
            tripType={tripType}
            selectedFare={
              cheapestTrip
                ? { priceCents: cheapestTrip.priceCents, currency: cheapestTrip.currency }
                : undefined
            }
          />

          <BusSearchSummary resultCount={outboundTrips.length + (returnTrips?.length ?? 0)} />
          <BusSearchResults
            trips={outboundTrips}
            returnTrips={returnTrips}
            from={from}
            to={to}
            date={onwardDate}
            returnDate={returnDate}
            tripType={tripType}
            errorMessage={lookupError}
          />

          {seo && <RouteSeoContent route={seo.route} operators={seo.operators} related={seo.related} />}
        </div>
      </main>
    </>
  );
}
