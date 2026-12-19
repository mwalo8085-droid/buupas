import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("../db-pg", () => ({
  all: vi.fn(() => []),
  one: vi.fn(() => undefined),
  run: vi.fn(() => ({ changes: 1, lastInsertRowid: 0 })),
  newId: () => `route-id-${Math.random().toString(36).slice(2)}`,
}));

import { all, one, run } from "../db-pg";
import {
  createRoute,
  deleteRoute,
  getRoute,
  listRoutes,
  setRouteStatus,
  updateRoute,
  type Route,
} from "./bus";

const mockAll = all as any;
const mockOne = one as any;
const mockRun = run as any;

const cityRow = { id: "nairobi" };
const routeRow = {
  id: "route_1",
  origin_id: "nairobi",
  origin_name: "Nairobi",
  origin_county: "Nairobi",
  origin_country: "Kenya",
  destination_id: "mombasa",
  destination_name: "Mombasa",
  destination_county: "Mombasa",
  destination_country: "Kenya",
  distance_km: 485,
  duration_min: 480,
  base_price_cents: 150000,
  currency: "KES",
  status: "active",
  created_at: "2026-12-15T00:00:00.000Z",
  updated_at: "2026-12-15T00:00:00.000Z",
  schedule_count: "0",
};

const input = {
  originCityId: "nairobi",
  destinationCityId: "mombasa",
  distanceKm: 485,
  durationMin: 480,
  basePriceCents: 150000,
};

function resetMocks() {
  mockAll.mockReset().mockReturnValue([]);
  mockOne.mockReset().mockReturnValue(undefined);
  mockRun.mockReset().mockReturnValue({ changes: 1, lastInsertRowid: 0 });
}

beforeEach(() => {
  resetMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function expectErrorCode(fn: () => Promise<unknown>, code: string) {
  try {
    await fn();
    throw new Error("expected function to throw");
  } catch (e: any) {
    expect(e.code).toBe(code);
  }
}

describe("listRoutes", () => {
  it("returns routes joined to cities", async () => {
    mockAll.mockReturnValue([routeRow]);

    const routes = await listRoutes();

    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({
      id: "route_1",
      originId: "nairobi",
      originName: "Nairobi",
      destinationId: "mombasa",
      destinationName: "Mombasa",
      distanceKm: 485,
      durationMin: 480,
      basePriceCents: 150000,
      currency: "KES",
      status: "active",
      scheduleCount: 0,
    });
    const sql = mockAll.mock.calls[0][0];
    expect(sql).toContain("FROM routes r");
    expect(sql).not.toContain("train_");
  });

  it("applies query filter on origin/destination names", async () => {
    mockAll.mockReturnValue([]);

    await listRoutes({ query: "Nairobi" });

    const sql = mockAll.mock.calls[0][0];
    expect(sql).toContain("LOWER(oc.name) LIKE ? OR LOWER(dc.name) LIKE ?");
    expect(sql).toContain("FROM routes r");
    expect(sql).not.toContain("train_");
  });

  it("applies status filter", async () => {
    mockAll.mockReturnValue([]);

    await listRoutes({ status: "inactive" });

    const sql = mockAll.mock.calls[0][0];
    expect(sql).toContain("r.status = ?");
  });

  it("sorts by origin by default", async () => {
    mockAll.mockReturnValue([]);

    await listRoutes();

    const sql = mockAll.mock.calls[0][0];
    expect(sql).toContain("ORDER BY oc.name");
  });

  it("maps schedule_count to scheduleCount", async () => {
    mockAll.mockReturnValue([{ ...routeRow, schedule_count: "3" }]);

    const routes = await listRoutes();

    expect(routes[0].scheduleCount).toBe(3);
  });
});

describe("getRoute", () => {
  it("returns a route by id", async () => {
    mockOne.mockReturnValue(routeRow);

    const route = await getRoute("route_1");

    expect(route).toMatchObject({ id: "route_1", originId: "nairobi" });
    const sql = mockOne.mock.calls[0][0];
    expect(sql).toContain("FROM routes r");
    expect(sql).toContain("WHERE r.id = ?");
    expect(mockOne.mock.calls[0][1]).toBe("route_1");
  });

  it("returns undefined when route does not exist", async () => {
    mockOne.mockReturnValue(undefined);

    const route = await getRoute("nope");

    expect(route).toBeUndefined();
  });
});

describe("createRoute", () => {
  it("creates a route and returns it", async () => {
    mockOne
      .mockReturnValueOnce(cityRow) // origin city exists
      .mockReturnValueOnce(cityRow) // destination city exists
      .mockReturnValueOnce(undefined) // no duplicate
      .mockReturnValueOnce(routeRow); // getRoute result
    mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 0 });

    const route = await createRoute(input);

    expect(route).toMatchObject({
      id: "route_1",
      originId: "nairobi",
      destinationId: "mombasa",
      distanceKm: 485,
      durationMin: 480,
      basePriceCents: 150000,
      status: "active",
    } as Route);
    const insertSql = mockRun.mock.calls[0][0];
    expect(insertSql).toContain("INSERT INTO routes");
    expect(insertSql).not.toContain("train_");
  });

  it("rejects same origin and destination city", async () => {
    await expectErrorCode(
      () => createRoute({ ...input, destinationCityId: "nairobi" }),
      "invalid_request",
    );
  });

  it("rejects missing origin city", async () => {
    mockOne.mockReturnValueOnce(undefined);

    await expectErrorCode(() => createRoute(input), "not_found");
  });

  it("rejects missing destination city", async () => {
    mockOne.mockReturnValueOnce(cityRow).mockReturnValueOnce(undefined);

    await expectErrorCode(() => createRoute(input), "not_found");
  });

  it("prevents duplicate routes", async () => {
    mockOne.mockReturnValueOnce(cityRow).mockReturnValueOnce(cityRow).mockReturnValueOnce({ id: "existing_route" });

    await expectErrorCode(() => createRoute(input), "duplicate_route");
  });
});

describe("updateRoute", () => {
  it("updates a route and returns it", async () => {
    mockOne
      .mockReturnValueOnce(routeRow) // existing
      .mockReturnValueOnce({ ...routeRow, duration_min: 500 }); // updated getRoute
    mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 0 });

    const route = await updateRoute("route_1", { durationMin: 500 });

    expect(route?.durationMin).toBe(500);
    const updateSql = mockRun.mock.calls[0][0];
    expect(updateSql).toContain("UPDATE routes SET");
    expect(updateSql).toContain("WHERE id = ?");
  });

  it("returns undefined when route does not exist", async () => {
    mockOne.mockReturnValue(undefined);

    const route = await updateRoute("nope", { status: "inactive" });

    expect(route).toBeUndefined();
  });

  it("rejects same origin and destination after change", async () => {
    mockOne
      .mockReturnValueOnce(routeRow) // existing
      .mockReturnValueOnce(cityRow) // origin city exists (mombasa)
      .mockReturnValueOnce(cityRow); // destination city exists (mombasa)

    await expectErrorCode(
      () => updateRoute("route_1", { originCityId: "mombasa", destinationCityId: "mombasa" }),
      "invalid_request",
    );
  });

  it("prevents duplicate routes when cities change", async () => {
    mockOne
      .mockReturnValueOnce(routeRow) // existing
      .mockReturnValueOnce(cityRow) // origin city exists
      .mockReturnValueOnce(cityRow) // destination city exists
      .mockReturnValueOnce({ id: "other_route" }); // duplicate

    await expectErrorCode(
      () => updateRoute("route_1", { originCityId: "nairobi", destinationCityId: "mombasa" }),
      "duplicate_route",
    );
  });
});

describe("setRouteStatus", () => {
  it("delegates to updateRoute with status", async () => {
    mockOne
      .mockReturnValueOnce(routeRow) // existing in updateRoute
      .mockReturnValueOnce({ ...routeRow, status: "inactive" }); // getRoute result
    mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 0 });

    const route = await setRouteStatus("route_1", "inactive");

    expect(route?.status).toBe("inactive");
    const updateSql = mockRun.mock.calls[0][0];
    expect(updateSql).toContain("UPDATE routes SET");
    expect(updateSql).toContain("WHERE id = ?");
  });
});

describe("deleteRoute", () => {
  it("deletes a route when no schedules reference it", async () => {
    mockOne.mockReturnValueOnce(routeRow).mockReturnValueOnce({ count: "0" });
    mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 0 });

    await deleteRoute("route_1");

    const deleteSql = mockRun.mock.calls[mockRun.mock.calls.length - 1][0];
    expect(deleteSql).toContain("DELETE FROM routes WHERE id = ?");
    expect(deleteSql).not.toContain("train_");
  });

  it("throws notFound when route does not exist", async () => {
    mockOne.mockReturnValue(undefined);

    await expectErrorCode(() => deleteRoute("nope"), "not_found");
  });

  it("protects routes in use by schedules", async () => {
    mockOne.mockReturnValueOnce(routeRow).mockReturnValueOnce({ count: "2" });

    await expectErrorCode(() => deleteRoute("route_1"), "route_in_use");
  });
});
