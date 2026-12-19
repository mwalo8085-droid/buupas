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
  listRouteOperators,
  listSeoHotels,
  listSeoOperators,
  listSeoRoutes,
} from "./services/seo";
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
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/buses`);
    expect(urls).toContain(`${SITE_URL}/buses/nairobi-to-kisumu`);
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
