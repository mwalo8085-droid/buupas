/**
 * Guest checkout and SEO data, against a real PostgreSQL engine (PGlite).
 *
 * The guest tests drive the real API route handlers exactly as the browser does: no session
 * cookie, only the access token the server returns when the booking is created. They guard
 * the regression where an anonymous customer was shown
 * "Access token is required for guest booking access." right after booking.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD = "SecurePass1!";

import { resetTestDatabase } from "../test/pg-shim";
import { createPool } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import { searchTrips, resolveCity } from "./services/bus";
import {
  getSeoOperator,
  getSeoRoute,
  listOperatorRoutes,
  listPopularRoutes,
  listRouteDepartures,
  listRouteOperators,
  listRoutesFromCity,
  listSeoHotels,
  listSeoOperators,
  listSeoRoutes,
} from "./services/seo";
import { renderToStaticMarkup } from "react-dom/server";
import RouteSeoContent from "@/components/RouteSeoContent";
import { generateMetadata as routeMetadata } from "@/app/buses/[route]/page";
import { all as dbAll, run as dbRun } from "./db";
import { POST as createBusBookingRoute } from "@/app/api/v1/bookings/bus/route";
import { GET as getBookingRoute } from "@/app/api/v1/bookings/[reference]/route";
import { POST as cancelBookingRoute } from "@/app/api/v1/bookings/[reference]/cancel/route";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { SITE_URL } from "@/lib/site";

beforeAll(async () => {
  await resetTestDatabase();
  const pool = createPool("unpooled");
  await runMigrations(pool, { seed: "force" });
});

const ORIGIN = "http://localhost";

function request(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

const ctx = (reference: string) => ({ params: Promise.resolve({ reference }) });

async function bookAsGuest(seatNumber: number) {
  const travelDate = addDays(todayInNairobi(), 4);
  const { trips } = await searchTrips({ from: "nairobi", to: "kisumu", date: travelDate, passengers: 1 });
  const trip = trips[0];
  const response = await createBusBookingRoute(
    request("/api/v1/bookings/bus", {
      method: "POST",
      body: {
        scheduleId: trip.scheduleId,
        travelDate,
        seats: [{ seatNumber, passengerName: "Wanjiru Kamau", passengerPhone: "+254712345678" }],
        contact: { name: "Wanjiru Kamau", phone: "+254712345678" },
      },
    }),
    undefined as never,
  );
  const payload = (await response.json()) as { booking: { reference: string; accessToken?: string } };
  return { response, booking: payload.booking };
}

describe("guest bus booking (no login)", () => {
  it("lets an anonymous customer book and hands back an access token", async () => {
    const { response, booking } = await bookAsGuest(11);
    expect(response.status).toBe(201);
    expect(booking.reference).toMatch(/^BP-/);
    expect(booking.accessToken).toMatch(/^bpt_/);
  });

  it("opens the booking page data with the token the booking link carries", async () => {
    const { booking } = await bookAsGuest(12);
    const response = await getBookingRoute(
      request(`/api/v1/bookings/${booking.reference}`, { headers: { "x-access-token": booking.accessToken! } }),
      ctx(booking.reference),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { booking: { reference: string; status: string; contact: { name: string } } };
    expect(body.booking.reference).toBe(booking.reference);
    expect(body.booking.status).toBe("pending");
    expect(body.booking.contact.name).toBe("Wanjiru Kamau");
  });

  it("keeps the booking private: no token, or a wrong token, is refused", async () => {
    const { booking } = await bookAsGuest(13);
    const without = await getBookingRoute(request(`/api/v1/bookings/${booking.reference}`), ctx(booking.reference));
    expect(without.status).toBe(401);
    const wrong = await getBookingRoute(
      request(`/api/v1/bookings/${booking.reference}`, { headers: { "x-access-token": "bpt_nope" } }),
      ctx(booking.reference),
    );
    expect(wrong.status).toBe(401);
  });

  it("lets the guest cancel with the token, and not without it", async () => {
    const { booking } = await bookAsGuest(14);
    const refused = await cancelBookingRoute(
      request(`/api/v1/bookings/${booking.reference}/cancel`, { method: "POST" }),
      ctx(booking.reference),
    );
    expect(refused.status).toBe(401);

    const ok = await cancelBookingRoute(
      request(`/api/v1/bookings/${booking.reference}/cancel`, {
        method: "POST",
        headers: { "x-access-token": booking.accessToken! },
      }),
      ctx(booking.reference),
    );
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { booking: { status: string } }).booking.status).toBe("cancelled");
  });
});

describe("route pages", () => {
  it("builds the spec title, description, canonical and share tags for a real route", async () => {
    const meta = await routeMetadata({ params: Promise.resolve({ route: "nairobi-to-kisumu" }) });
    expect((meta.title as { absolute: string }).absolute).toBe(
      "Bus Tickets from Nairobi to Kisumu | Book Online – BuuPass",
    );
    expect(meta.description).toMatch(/^Compare available buses, departure times and ticket prices from Nairobi to Kisumu/);
    expect(meta.description!.length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/buses/nairobi-to-kisumu`);
    expect(meta.openGraph?.url).toBe(`${SITE_URL}/buses/nairobi-to-kisumu`);
    expect(meta.openGraph?.images).toBeDefined();
    expect((meta.twitter as { card: string }).card).toBe("summary_large_image");
    expect(meta.robots).toBeUndefined();
  });

  it("serves URL variants from the same canonical page", async () => {
    const meta = await routeMetadata({ params: Promise.resolve({ route: "Nairobi-to-Kisumu" }) });
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/buses/nairobi-to-kisumu`);
  });

  it("keeps routes that do not exist out of the index", async () => {
    const meta = await routeMetadata({ params: Promise.resolve({ route: "nairobi-to-atlantis" }) });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it("renders real departures, operators, FAQ and booking call to action as HTML", async () => {
    const route = (await getSeoRoute("nairobi", "kisumu"))!;
    const [operators, departures, related] = await Promise.all([
      listRouteOperators("nairobi", "kisumu"),
      listRouteDepartures("nairobi", "kisumu"),
      listRoutesFromCity("nairobi", 5),
    ]);
    expect(departures.length).toBeGreaterThan(0);

    const html = renderToStaticMarkup(
      RouteSeoContent({ route, operators, departures, related }),
    );
    expect(html).toContain("Bus tickets from Nairobi to Kisumu");
    expect(html).toContain('href="#available-buses"');
    expect(html).toContain("<table");
    expect(html).toContain(operators[0].name);
    expect(html).toContain("/how-to-book-a-bus-ticket");
    expect(html).toContain("application/ld+json");
    // Every JSON-LD block must be valid JSON.
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
    expect(blocks.length).toBe(1);
    for (const block of blocks) expect(() => JSON.parse(block[1])).not.toThrow();
  });
});

describe("operator URLs with messy slugs", () => {
  it("exposes one clean lowercase slug and finds the operator from any spelling", async () => {
    const now = new Date().toISOString();
    await dbRun(
      "INSERT INTO operators (id, slug, name, rating, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?)",
      "op_messy", "Greenline safaris", "Greenline operator", 4.2, now, now,
    );
    const route = (await listSeoRoutes())[0];
    const schedule = (await listRouteDepartures(route.originId, route.destinationId))[0];
    expect(schedule).toBeDefined();
    const routeRows = await dbAll<{ id: string }>(
      "SELECT id FROM routes WHERE origin_city_id = ? AND destination_city_id = ?", route.originId, route.destinationId,
    );
    await dbRun(
      `INSERT INTO schedules (id, route_id, operator_id, depart_time, duration_min, price_cents, currency, bus_class, total_seats, status, created_at, updated_at)
       VALUES (?, ?, ?, '05:15', 360, 150000, 'KES', 'Normal', 40, 'active', ?, ?)`,
      "sch_messy", routeRows[0].id, "op_messy", now, now,
    );

    const found = await getSeoOperator("Greenline%20safaris");
    expect(found?.id).toBe("op_messy");
    expect(found?.urlSlug).toBe("greenline-safaris");
    expect((await getSeoOperator("greenline-safaris"))?.id).toBe("op_messy");
    expect((await getSeoOperator("GREENLINE SAFARIS"))?.id).toBe("op_messy");

    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain(`${SITE_URL}/operator/greenline-safaris`);
    expect(urls.some((url) => /[A-Z ]|%20/.test(url.replace(SITE_URL, "")))).toBe(false);
  });
});

describe("SEO data", () => {
  it("resolves city ids and names used in route URLs", async () => {
    expect((await resolveCity("dar-es-salaam"))?.name).toBe("Dar es Salaam");
    expect((await resolveCity("Nairobi"))?.id).toBe("nairobi");
  });

  it("lists bookable routes with numeric fares and operator counts", async () => {
    const routes = await listSeoRoutes();
    expect(routes.length).toBeGreaterThan(10);
    const route = routes.find((item) => item.originId === "nairobi" && item.destinationId === "kisumu");
    expect(route).toBeDefined();
    expect(typeof route!.fromPriceCents).toBe("number");
    expect(route!.fromPriceCents).toBeGreaterThan(0);
    expect(typeof route!.operatorCount).toBe("number");
    expect(route!.operatorCount).toBeGreaterThan(0);

    expect(await getSeoRoute("nairobi", "kisumu")).toBeDefined();
    expect(await getSeoRoute("nairobi", "cape-town")).toBeUndefined();
  });

  it("ranks popular routes and finds operators per route and per operator", async () => {
    const popular = await listPopularRoutes(5);
    expect(popular).toHaveLength(5);

    const operators = await listRouteOperators("nairobi", "kisumu");
    expect(operators.length).toBeGreaterThan(0);

    const operator = await getSeoOperator(operators[0].slug);
    expect(operator?.name).toBe(operators[0].name);
    const routes = await listOperatorRoutes(operators[0].id);
    expect(routes.some((route) => route.originId === "nairobi" && route.destinationId === "kisumu")).toBe(true);

    expect(await getSeoOperator("does-not-exist")).toBeUndefined();
    expect((await listSeoOperators()).length).toBeGreaterThan(0);
    expect((await listSeoHotels()).length).toBe(12);
  });

  it("puts every bookable page in the sitemap on the canonical host", async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain(SITE_URL); // home: no trailing slash, same as its canonical tag
    expect(urls).toContain(`${SITE_URL}/buses`);
    expect(urls).toContain(`${SITE_URL}/buses/nairobi-to-kisumu`);
    for (const page of ["about-us", "contact-us", "terms-and-conditions", "privacy-policy", "how-to-book-a-bus-ticket"]) {
      expect(urls).toContain(`${SITE_URL}/${page}`);
    }
    // Pages that are not ready for Google stay out.
    expect(urls.some((url) => /referrals|trainsfrontend|\/flights|tours\/request/.test(url))).toBe(false);
    expect(urls.some((url) => url.startsWith(`${SITE_URL}/operator/`))).toBe(true);
    expect(urls.some((url) => url.startsWith(`${SITE_URL}/hotels/`))).toBe(true);
    // No duplicates, and nothing private.
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.some((url) => /\/(admin|api|bookings)\b/.test(url))).toBe(false);
  });

  it("robots.txt blocks private areas and announces the sitemap", () => {
    const result = robots();
    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = ([] as string[]).concat(rules.disallow ?? []);
    expect(disallow).toEqual(expect.arrayContaining(["/api/", "/admin", "/bookings/"]));
    expect(rules.allow).toBe("/");
  });
});
