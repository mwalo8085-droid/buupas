/** Admin-typed cities, and the list queries behind the "New trip" form (it failed on buses). */
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";

import { resetTestDatabase } from "../test/pg-shim";
import { createPool } from "./db";
import { runMigrations } from "./migrate";
import { createCity, createRoute, listBuses, listCities, listOperators, listRoutes, searchRoutes, updateRoute } from "./services/bus";

beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(createPool("unpooled"), { seed: "force" });
});

describe("createCity", () => {
  it("adds a new city with a tidy name and a url-safe id", async () => {
    const result = await createCity({ name: "  kisii   town " });
    expect(result.created).toBe(true);
    expect(result.city).toMatchObject({ id: "kisii-town", name: "Kisii Town", country: "Kenya", county: null });
    expect((await listCities("kisii", 20)).map((city) => city.id)).toContain("kisii-town");
  });

  it("keeps names typed with mixed case as typed", async () => {
    expect((await createCity({ name: "Mai Mahiu" })).city.name).toBe("Mai Mahiu");
    expect((await createCity({ name: "Voi" , county: "Taita Taveta County" })).city.county).toBe("Taita Taveta County");
  });

  it("returns the existing city instead of duplicating it, ignoring case", async () => {
    const again = await createCity({ name: "NAIROBI" });
    expect(again.created).toBe(false);
    expect(again.city.id).toBe("nairobi");
    expect((await createCity({ name: "kisii town" })).created).toBe(false);
  });

  it("gives colliding slugs their own id", async () => {
    const first = await createCity({ name: "St. Mary's" });
    const second = await createCity({ name: "St Mary's" });
    expect(first.created && second.created).toBe(true);
    expect(second.city.id).not.toBe(first.city.id);
  });

  it("rejects empty or meaningless names", async () => {
    await expect(createCity({ name: "" })).rejects.toMatchObject({ status: 400 });
    await expect(createCity({ name: "a" })).rejects.toMatchObject({ status: 400 });
    await expect(createCity({ name: "1234" })).rejects.toMatchObject({ status: 400 });
    await expect(createCity({})).rejects.toMatchObject({ status: 400 });
  });

  it("lets a route be created between two typed-in cities", async () => {
    const from = (await createCity({ name: "Kitale" })).city;
    const to = (await createCity({ name: "Lodwar" })).city;
    const route = await createRoute({
      originCityId: from.id,
      destinationCityId: to.id,
      durationMin: 300,
      basePriceCents: 200000,
    });
    expect(route.originName).toBe("Kitale");
    expect((await listRoutes({ status: "active" })).some((item) => item.id === route.id)).toBe(true);
  });
});

describe("routes offered to customers on the homepage", () => {
  it("lists a newly added route straight away, and hides it when deactivated", async () => {
    const from = (await createCity({ name: "Garissa" })).city;
    const to = (await createCity({ name: "Wajir" })).city;
    const route = await createRoute({
      originCityId: from.id,
      destinationCityId: to.id,
      durationMin: 240,
      basePriceCents: 150000,
    });

    const visible = await searchRoutes({});
    expect(visible.some((item) => item.id === route.id && item.destination.name === "Wajir")).toBe(true);
    expect((await searchRoutes({ origin: "Garissa" })).map((item) => item.destination.name)).toEqual(["Wajir"]);

    await updateRoute(route.id, { status: "inactive" });
    expect((await searchRoutes({})).some((item) => item.id === route.id)).toBe(false);
    expect((await searchRoutes({ includeInactive: true })).some((item) => item.id === route.id)).toBe(true);
  });
});

describe("lists used by the New trip form", () => {
  it("filters buses and operators by status without erroring", async () => {
    expect((await listBuses({ status: "active" })).length).toBeGreaterThan(0);
    expect((await listBuses({ status: "active", query: "ke", busType: "standard" })).length).toBeGreaterThanOrEqual(0);
    expect((await listOperators({ status: "active" })).length).toBeGreaterThan(0);
    expect((await listRoutes({ status: "active", query: "nai" })).length).toBeGreaterThan(0);
  });
});
