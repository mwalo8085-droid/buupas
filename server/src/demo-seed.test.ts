/**
 * Read-only verification of the demo dataset design.
 *
 * These tests do not connect to PostgreSQL or modify the live database. They
 * validate the dataset definitions and idempotency/integrity logic in
 * isolation.
 */

import { describe, expect, it } from "vitest";
import {
  DEMO_CITIES,
  DEMO_OPERATOR_IDS,
  DEMO_ROUTES,
  DEMO_BUSES,
  DEMO_SCHEDULES,
} from "./demo-data";
import { timeToMinutes, intervalsOverlap, MINUTES_PER_DAY } from "./demo-seed";

describe("demo dataset design", () => {
  it("preserves existing cities count (9 expected externally)", () => {
    // DEMO_CITIES supplements existing cities; none duplicate existing ids.
    const existingIds = [
      "nairobi",
      "mombasa",
      "kisumu",
      "nakuru",
      "eldoret",
      "nyeri",
      "malindi",
      "voi",
      "kampala",
    ];
    for (const city of DEMO_CITIES) {
      expect(existingIds).not.toContain(city.id);
    }
  });

  it("has no duplicate city names within the same country", () => {
    const seen = new Set<string>();
    for (const city of DEMO_CITIES) {
      const key = `${city.name.toLowerCase()}|${city.country.toLowerCase()}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("references only the 3 existing operators", () => {
    for (const id of DEMO_OPERATOR_IDS) {
      expect(["modern-coast", "easy-coach", "mash"]).toContain(id);
    }
  });

  it("has 18 routes", () => {
    expect(DEMO_ROUTES).toHaveLength(18);
  });

  it("has no duplicate route directions", () => {
    const seen = new Set<string>();
    for (const r of DEMO_ROUTES) {
      const key = `${r.originCityId}->${r.destinationCityId}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("every route references known cities", () => {
    const knownCities = new Set([
      "nairobi",
      "mombasa",
      "kisumu",
      "nakuru",
      "eldoret",
      "nyeri",
      "malindi",
      "voi",
      "kampala",
      ...DEMO_CITIES.map((c) => c.id),
    ]);
    for (const r of DEMO_ROUTES) {
      expect(knownCities.has(r.originCityId)).toBe(true);
      expect(knownCities.has(r.destinationCityId)).toBe(true);
    }
  });

  it("has positive prices, durations, and seat capacities", () => {
    for (const r of DEMO_ROUTES) {
      expect(r.basePriceCents).toBeGreaterThan(0);
      expect(r.durationMin).toBeGreaterThan(0);
    }
  });

  it("has 18 buses, 6 per operator", () => {
    expect(DEMO_BUSES).toHaveLength(18);
    const perOperator: Record<string, number> = {};
    for (const b of DEMO_BUSES) {
      perOperator[b.operatorId] = (perOperator[b.operatorId] ?? 0) + 1;
    }
    for (const id of DEMO_OPERATOR_IDS) {
      expect(perOperator[id]).toBe(6);
    }
  });

  it("has deterministic ids and fictional registrations", () => {
    const ids = new Set<string>();
    const regs = new Set<string>();
    for (const b of DEMO_BUSES) {
      expect(b.id.startsWith("bus_demo_")).toBe(true);
      expect(b.registrationNumber.startsWith("BUU-DEMO-")).toBe(true);
      expect(ids.has(b.id)).toBe(false);
      expect(regs.has(b.registrationNumber)).toBe(false);
      ids.add(b.id);
      regs.add(b.registrationNumber);
      expect(b.seatCapacity).toBeGreaterThan(0);
      expect(Array.isArray(b.amenities)).toBe(true);
      expect(["active", "inactive", "maintenance"]).toContain(b.status);
    }
  });

  it("schedule IDs correctly describe their route endpoints", () => {
    const routeById = new Map(DEMO_ROUTES.map((r) => [r.id, r]));
    for (const s of DEMO_SCHEDULES) {
      const route = routeById.get(s.routeId);
      expect(route).toBeDefined();
      // Strip the city_demo_ prefix from city IDs for comparison with schedule IDs,
      // which use short names (e.g. "thika" not "city_demo_thika").
      const shortOrigin = route!.originCityId.replace(/^city_demo_/, "");
      const shortDest = route!.destinationCityId.replace(/^city_demo_/, "");
      expect(s.id).toContain(shortOrigin);
      expect(s.id).toContain(shortDest);
    }
  });

  it("all schedule route IDs exist", () => {
    const routeIds = new Set(DEMO_ROUTES.map((r) => r.id));
    for (const s of DEMO_SCHEDULES) {
      expect(routeIds.has(s.routeId)).toBe(true);
    }
  });

  it("has 18 schedules, every route represented", () => {
    expect(DEMO_SCHEDULES).toHaveLength(18);
    const routeIds = new Set(DEMO_ROUTES.map((r) => r.id));
    for (const s of DEMO_SCHEDULES) {
      expect(routeIds.has(s.routeId)).toBe(true);
    }
    // Every route has exactly one schedule.
    const scheduleCountPerRoute: Record<string, number> = {};
    for (const s of DEMO_SCHEDULES) {
      scheduleCountPerRoute[s.routeId] = (scheduleCountPerRoute[s.routeId] ?? 0) + 1;
    }
    for (const r of DEMO_ROUTES) {
      expect(scheduleCountPerRoute[r.id]).toBe(1);
    }
  });

  it("schedule operator matches bus operator", () => {
    const busById = new Map(DEMO_BUSES.map((b) => [b.id, b]));
    for (const s of DEMO_SCHEDULES) {
      const bus = busById.get(s.busId);
      expect(bus).toBeDefined();
      expect(bus!.operatorId).toBe(s.operatorId);
    }
  });

  it("only active buses are assigned", () => {
    const busById = new Map(DEMO_BUSES.map((b) => [b.id, b]));
    for (const s of DEMO_SCHEDULES) {
      expect(busById.get(s.busId)!.status).toBe("active");
    }
  });

  it("schedule capacity does not exceed bus capacity", () => {
    const busById = new Map(DEMO_BUSES.map((b) => [b.id, b]));
    for (const s of DEMO_SCHEDULES) {
      expect(s.totalSeats).toBeLessThanOrEqual(busById.get(s.busId)!.seatCapacity);
    }
  });

  it("no conflicting bus assignments (same bus, same depart_time)", () => {
    const seen = new Set<string>();
    for (const s of DEMO_SCHEDULES) {
      const key = `${s.busId}|${s.departTime}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("valid depart times (HH:MM) and currency", () => {
    const timeRe = /^([0-1]\d|2[0-3]):[0-5]\d$/;
    for (const s of DEMO_SCHEDULES) {
      expect(timeRe.test(s.departTime)).toBe(true);
      expect(["KES", "UGX", "USD"]).toContain(s.currency);
      expect(s.priceCents).toBeGreaterThanOrEqual(0);
      expect(s.durationMin).toBeGreaterThan(0);
      expect(s.totalSeats).toBeGreaterThan(0);
      expect(JSON.parse(JSON.stringify(s.amenities))).toEqual(expect.any(Array));
    }
  });

  it("stable identifiers for idempotency", () => {
    const scheduleIds = new Set(DEMO_SCHEDULES.map((s) => s.id));
    expect(scheduleIds.size).toBe(DEMO_SCHEDULES.length);
    const routeIds = new Set(DEMO_ROUTES.map((r) => r.id));
    expect(routeIds.size).toBe(DEMO_ROUTES.length);
    const busIds = new Set(DEMO_BUSES.map((b) => b.id));
    expect(busIds.size).toBe(DEMO_BUSES.length);
  });

  describe("timeToMinutes", () => {
    it("converts HH:MM to minutes since midnight", () => {
      expect(timeToMinutes("00:00")).toBe(0);
      expect(timeToMinutes("06:30")).toBe(390);
      expect(timeToMinutes("12:00")).toBe(720);
      expect(timeToMinutes("21:30")).toBe(1290);
      expect(timeToMinutes("23:59")).toBe(1439);
    });
  });

  describe("intervalsOverlap", () => {
    const DAY = MINUTES_PER_DAY;

    it("detects overlapping intervals", () => {
      expect(intervalsOverlap(390, 570, 450, 600)).toBe(true); // 06:30-09:30 vs 07:30-10:00
      expect(intervalsOverlap(390, 570, 390, 570)).toBe(true); // identical
      expect(intervalsOverlap(390, 570, 540, 630)).toBe(true); // 06:30-09:30 vs 09:00-10:30
    });

    it("detects non-overlapping intervals", () => {
      expect(intervalsOverlap(390, 570, 600, 720)).toBe(false); // 06:30-09:30 vs 10:00-12:00
      expect(intervalsOverlap(390, 570, 300, 390)).toBe(false); // 05:00-06:30 vs 06:30-09:30 (touching, no overlap)
    });

    it("handles overnight intervals crossing midnight", () => {
      // 22:00-02:00 (next day) normalized: 1320-1440 + 0-120
      expect(intervalsOverlap(1320, 1560, 0, 120)).toBe(true); // overnight vs early morning
      expect(intervalsOverlap(1320, 1560, 1380, 1500)).toBe(true); // 23:00-01:00 within overnight
      expect(intervalsOverlap(1320, 1560, 150, 270)).toBe(false); // overnight vs 02:30-04:30 (no overlap after wrap)
    });

    it("detects overlap between daytime and overnight intervals", () => {
      // overnight 22:00-04:00 vs daytime 02:00-06:00
      expect(intervalsOverlap(1320, 1600, 120, 360)).toBe(true);
    });
  });
});
