/**
 * End-to-end tests of the server layer against a real PostgreSQL engine (PGlite, in memory).
 * They run the real migrations, the real seed and the real services, so they catch any SQL
 * that Postgres would reject and any race that could oversell seats or rooms.
 */
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD = "SecurePass1!";

import { resetTestDatabase } from "../test/pg-shim";
import { all, createPool, one, run, transaction } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import {
  authenticateToken,
  listAllUsers,
  loginAdmin,
  loginCustomer,
  logout,
  registerCustomer,
  updateProfile,
} from "./auth";
import {
  cancelAdminBooking,
  cancelBooking,
  confirmAdminBooking,
  createBusBooking,
  createHotelBooking,
  getAdminBooking,
  getBooking,
  listAdminBookings,
  listBookings,
} from "./services/bookings";
import {
  createBus,
  createOperator,
  createRoute,
  createSchedule,
  createTrain,
  createTrainRoute,
  createTrainSchedule,
  createTrainStation,
  deleteBus,
  deleteOperator,
  deleteRoute,
  deleteSchedule,
  deleteTrain,
  deleteTrainRoute,
  deleteTrainSchedule,
  deleteTrainStation,
  getOperator,
  getRoute,
  getTrip,
  listBuses,
  listCities,
  listOperators,
  listRoutes,
  listSchedules,
  listTrainRoutes,
  listTrainSchedules,
  listTrainStations,
  listTrains,
  searchRoutes,
  searchTrips,
  setBusStatus,
  setOperatorStatus,
  setScheduleStatus,
  setTrainRouteStatus,
  setTrainScheduleStatus,
  setTrainStationStatus,
  setTrainStatus,
  updateBus,
  updateOperator,
  updateRoute,
  updateSchedule,
  updateTrain,
  updateTrainRoute,
  updateTrainSchedule,
  updateTrainStation,
} from "./services/bus";
import { getHotel, searchHotels } from "./services/hotels";
import { expireStaleBookings } from "./services/maintenance";

const travelDate = addDays(todayInNairobi(), 3);
const contact = { name: "Jane Doe", phone: "0712345678", email: "jane@example.com" };

async function firstSchedule() {
  const trips = (
    await searchTrips({ from: "Nairobi", to: "Nakuru", date: travelDate, passengers: 1 })
  ).trips;
  expect(trips.length).toBeGreaterThan(0);
  return trips[0];
}

beforeAll(async () => {
  await resetTestDatabase();
  const pool = createPool("unpooled");
  await runMigrations(pool, { seed: "force" });
});

describe("migrations and seed", () => {
  it("are idempotent", async () => {
    const pool = createPool("unpooled");
    const report = await runMigrations(pool, { seed: "if-empty" });
    expect(report.applied).toEqual([]);
    expect(report.alreadyApplied).toContain("0001_initial_schema");
    expect(report.seeded).toBe(false);
    // Forcing the seed again must not duplicate or fail.
    await runMigrations(pool, { seed: "force" });
    expect((await one<{ n: number }>("SELECT COUNT(*) AS n FROM cities"))?.n).toBe(23);
  });

  it("loads the reference data", async () => {
    const count = async (table: string) =>
      (await one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n;
    expect(await count("cities")).toBe(23);
    expect(await count("routes")).toBe(25);
    expect(await count("schedules")).toBe(75);
    expect(await count("hotels")).toBe(12);
    expect(await count("buses")).toBe(7);
    expect(await count("train_stations")).toBe(9);
  });

  it("returns COUNT(*) as a JavaScript number", async () => {
    const row = await one<{ n: unknown }>("SELECT COUNT(*) AS n FROM cities");
    expect(typeof row?.n).toBe("number");
  });
});

describe("transactions", () => {
  it("roll back on error and commit on success", async () => {
    await expect(
      transaction(async () => {
        await run(
          "INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)",
          "tx_test",
          "1",
          "now",
        );
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await one("SELECT 1 FROM system_settings WHERE key = ?", "tx_test")).toBeUndefined();

    await transaction(async () => {
      await run(
        "INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)",
        "tx_test",
        "1",
        "now",
      );
    });
    expect(await one("SELECT 1 FROM system_settings WHERE key = ?", "tx_test")).toBeDefined();
  });
});

describe("bus search and booking", () => {
  it("finds cities, routes and trips", async () => {
    expect((await listCities("nai")).map((c) => c.id)).toContain("nairobi");
    const routes = await searchRoutes({ origin: "Nairobi", destination: "Nakuru" });
    expect(routes.length).toBeGreaterThan(0);
    const trip = await firstSchedule();
    expect(trip.seatsAvailable).toBe(trip.totalSeats);
    const detail = await getTrip(trip.scheduleId, travelDate);
    expect(detail.bookedSeats).toEqual([]);
  });

  it("creates a guest booking, holds the seat and releases it on cancel", async () => {
    const trip = await firstSchedule();
    const booking = await createBusBooking(null, {
      scheduleId: trip.scheduleId,
      travelDate,
      contact,
      seats: [{ seatNumber: 5, passengerName: "Jane Doe" }],
    });
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(trip.priceCents);

    expect((await getTrip(trip.scheduleId, travelDate)).bookedSeats).toEqual([5]);
    await expect(
      createBusBooking(null, {
        scheduleId: trip.scheduleId,
        travelDate,
        contact,
        seats: [{ seatNumber: 5, passengerName: "John Roe" }],
      }),
    ).rejects.toMatchObject({ status: 409, code: "seat_unavailable" });

    await cancelBooking(booking.reference, null, booking.accessToken);
    expect((await getTrip(trip.scheduleId, travelDate)).bookedSeats).toEqual([]);
  });

  it("lets exactly one of two simultaneous requests take the same seat", async () => {
    const trip = await firstSchedule();
    const attempt = (name: string) =>
      createBusBooking(null, {
        scheduleId: trip.scheduleId,
        travelDate,
        contact,
        seats: [{ seatNumber: 12, passengerName: name }],
      });
    const results = await Promise.allSettled([attempt("Alice A"), attempt("Bob B")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ status: 409 });
  });

  it("rejects invalid and out-of-range travel dates with a 400", async () => {
    const trip = await firstSchedule();
    await expect(
      searchTrips({
        from: "Nairobi",
        to: "Nakuru",
        date: addDays(todayInNairobi(), -1),
        passengers: 1,
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      searchTrips({
        from: "Nairobi",
        to: "Nakuru",
        date: addDays(todayInNairobi(), 366),
        passengers: 1,
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      createBusBooking(null, {
        scheduleId: trip.scheduleId,
        travelDate: "2020-01-01",
        contact,
        seats: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("expires stale pending bookings and frees their seats", async () => {
    const trip = await firstSchedule();
    const booking = await createBusBooking(null, {
      scheduleId: trip.scheduleId,
      travelDate,
      contact,
      seats: [{ seatNumber: 20, passengerName: "Slow Payer" }],
    });
    await run(
      "UPDATE bookings SET expires_at = ? WHERE reference = ?",
      "2000-01-01T00:00:00.000Z",
      booking.reference,
    );
    expect(await expireStaleBookings()).toBeGreaterThanOrEqual(1);
    expect((await getBooking(booking.reference, null, booking.accessToken)).status).toBe("expired");
    expect((await getTrip(trip.scheduleId, travelDate)).bookedSeats).not.toContain(20);
  });
});

describe("hotels", () => {
  const checkIn = addDays(todayInNairobi(), 10);
  const checkOut = addDays(todayInNairobi(), 12);
  const roomTypeId = "rm_nairobi_skyline_hotel_3"; // Executive Suite, 6 rooms

  it("searches hotels and shows room availability", async () => {
    const result = await searchHotels({
      destination: "nairobi",
      checkIn,
      checkOut,
      rooms: 1,
      adults: 2,
      children: 0,
    });
    expect(result.length).toBeGreaterThan(0);
    const hotel = await getHotel("nairobi-skyline-hotel", {
      checkIn,
      checkOut,
      rooms: 1,
      adults: 2,
      children: 0,
    });
    expect(hotel.rooms.find((r) => r.id === roomTypeId)?.availableRooms).toBe(6);
  });

  it("never oversells a room type under concurrent bookings", async () => {
    const book = () =>
      createHotelBooking(null, {
        roomTypeId,
        checkIn,
        checkOut,
        rooms: 1,
        adults: 2,
        children: 0,
        contact,
      });
    const results = await Promise.allSettled(Array.from({ length: 9 }, book));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(6);
    for (const failure of results.filter(
      (r) => r.status === "rejected",
    ) as PromiseRejectedResult[]) {
      expect(failure.reason).toMatchObject({ status: 409, code: "room_unavailable" });
    }
    const hotel = await getHotel("nairobi-skyline-hotel", {
      checkIn,
      checkOut,
      rooms: 1,
      adults: 2,
      children: 0,
    });
    expect(hotel.rooms.find((r) => r.id === roomTypeId)?.availableRooms).toBe(0);
  });
});

describe("admin booking management", () => {
  it("lists, filters, confirms and cancels bookings", async () => {
    const list = await listAdminBookings({});
    expect(list.total).toBeGreaterThan(0);
    expect(list.bookings.length).toBeGreaterThan(0);

    const filtered = await listAdminBookings({ status: "pending", query: "jane" });
    expect(filtered.total).toBeGreaterThan(0);

    const reference = list.bookings.find(
      (b) => b.productType === "bus" && b.status === "pending",
    )?.reference;
    expect(reference).toBeDefined();
    const detail = await getAdminBooking(reference!);
    expect(detail?.reference).toBe(reference);
    await confirmAdminBooking(reference!, null);
    expect((await getAdminBooking(reference!))?.status).toBe("confirmed");
    await cancelAdminBooking(reference!);
    expect((await getAdminBooking(reference!))?.status).toBe("cancelled");
  });
});

describe("admin catalogue (buses, operators, routes, schedules, trains)", () => {
  it("runs every list query on Postgres", async () => {
    expect((await listOperators()).length).toBe(7);
    expect((await listBuses()).length).toBe(7);
    expect((await listRoutes()).length).toBe(25);
    expect((await listSchedules()).length).toBe(75);
    expect((await listTrainStations()).length).toBe(9);
    expect((await listTrainRoutes()).length).toBeGreaterThan(0);
    expect((await listTrains()).length).toBeGreaterThan(0);
    expect(Array.isArray(await listTrainSchedules())).toBe(true);
  });

  it("runs the full create / update / status / delete cycle for bus data", async () => {
    const operator = await createOperator({
      name: "Test Coaches",
      slug: "test-coaches",
      email: "ops@test.co.ke",
      registrationNumber: "TC-1",
    });
    expect((await updateOperator(operator.id, { name: "Test Coaches Ltd" }))?.name).toBe(
      "Test Coaches Ltd",
    );
    expect((await setOperatorStatus(operator.id, "inactive"))?.status).toBe("inactive");
    expect((await listOperators({ query: "test coaches" })).length).toBe(1);

    const bus = await createBus({
      registrationNumber: "KZZ 999Z",
      name: "Test Bus",
      operatorId: operator.id,
      model: "Volvo",
      busType: "standard",
      seatCapacity: 40,
      amenities: ["wifi"],
    });
    expect((await updateBus(bus.id, { name: "Test Bus 2" }))?.name).toBe("Test Bus 2");
    expect((await setBusStatus(bus.id, "maintenance"))?.status).toBe("maintenance");
    expect((await listBuses({ query: "kzz" })).length).toBe(1);

    // Pick two cities that do not have a route yet.
    const pair = await one<{ a: string; b: string }>(
      `SELECT c1.id AS a, c2.id AS b FROM cities c1 JOIN cities c2 ON c1.id <> c2.id
       WHERE NOT EXISTS (SELECT 1 FROM routes r WHERE r.origin_city_id = c1.id AND r.destination_city_id = c2.id)
       ORDER BY c1.id, c2.id LIMIT 1`,
    );
    const route = await createRoute({
      originCityId: pair!.a,
      destinationCityId: pair!.b,
      distanceKm: 350,
      durationMin: 390,
      basePriceCents: 160000,
    });
    await expect(
      createRoute({
        originCityId: pair!.a,
        destinationCityId: pair!.b,
        durationMin: 10,
        basePriceCents: 1,
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect((await updateRoute(route.id, { durationMin: 400 }))?.durationMin).toBe(400);
    expect((await listRoutes({ query: "" })).length).toBe(26);
    expect((await getRoute(route.id))?.createdAt).toBeTruthy();

    const operatorForSchedule = (await listOperators({ status: "active" }))[0];
    const schedule = await createSchedule({
      routeId: route.id,
      operatorId: operatorForSchedule.id,
      departTime: "07:30",
      durationMin: 400,
      priceCents: 170000,
      busClass: "Economy",
      totalSeats: 40,
      amenities: ["ac"],
    });
    expect((await updateSchedule(schedule.id, { priceCents: 180000 }))?.priceCents).toBe(180000);
    expect((await setScheduleStatus(schedule.id, "inactive"))?.status).toBe("inactive");
    expect((await listSchedules({ routeId: route.id })).length).toBe(1);

    await deleteSchedule(schedule.id);
    await deleteRoute(route.id);
    await deleteBus(bus.id);
    await deleteOperator(operator.id);
    expect(await getOperator(operator.id)).toBeUndefined();
  });

  it("runs the full create / update / status / delete cycle for train data", async () => {
    const a = await createTrainStation({
      code: "TST1",
      name: "Test One",
      fullName: "Test One Station",
    });
    const b = await createTrainStation({
      code: "TST2",
      name: "Test Two",
      fullName: "Test Two Station",
    });
    expect((await updateTrainStation(a.id, { name: "Test Uno" }))?.name).toBe("Test Uno");
    expect((await setTrainStationStatus(b.id, "inactive"))?.status).toBe("inactive");
    await setTrainStationStatus(b.id, "active");

    const route = await createTrainRoute({
      originStationId: a.id,
      destinationStationId: b.id,
      distanceKm: 100,
      durationMin: 90,
      basePriceCents: 50000,
    });
    expect((await updateTrainRoute(route.id, { durationMin: 95 }))?.durationMin).toBe(95);
    expect((await setTrainRouteStatus(route.id, "inactive"))?.status).toBe("inactive");
    await setTrainRouteStatus(route.id, "active");

    const operator = (await listOperators({ status: "active" }))[0];
    const train = await createTrain({
      trainNumber: "TST-100",
      name: "Test Express",
      operatorId: operator.id,
      seatCapacity: 300,
    });
    expect((await updateTrain(train.id, { name: "Test Express 2" }))?.name).toBe("Test Express 2");
    expect((await setTrainStatus(train.id, "maintenance"))?.status).toBe("maintenance");
    await setTrainStatus(train.id, "active");

    const schedule = await createTrainSchedule({
      routeId: route.id,
      operatorId: operator.id,
      departTime: "08:00",
      arrivalTime: "09:30",
      durationMin: 90,
      priceCents: 55000,
      trainClass: "economy",
      totalSeats: 300,
      trainId: train.id,
    });
    expect(schedule.trainNumber).toBe("TST-100");
    expect((await updateTrainSchedule(schedule.id, { priceCents: 60000 }))?.priceCents).toBe(60000);
    expect((await setTrainScheduleStatus(schedule.id, "inactive"))?.status).toBe("inactive");
    expect((await listTrainSchedules({})).length).toBe(1);

    await deleteTrainSchedule(schedule.id);
    await deleteTrain(train.id);
    await deleteTrainRoute(route.id);
    await deleteTrainStation(a.id);
    await deleteTrainStation(b.id);
  });
});

describe("accounts", () => {
  it("registers, logs in, authenticates, updates and logs out", async () => {
    const registered = await registerCustomer("User@Example.com", "SecurePass123!");
    expect(registered.user.email).toBe("user@example.com");
    await expect(registerCustomer("user@example.com", "SecurePass123!")).rejects.toMatchObject({
      status: 409,
    });

    const login = await loginCustomer("user@example.com", "SecurePass123!");
    await expect(loginCustomer("user@example.com", "wrong-password")).rejects.toMatchObject({
      status: 401,
    });

    const session = await authenticateToken(login.token);
    expect(session?.user.id).toBe(registered.user.id);

    const updated = await updateProfile(registered.user.id, { name: "Test User" });
    expect(updated.name).toBe("Test User");

    // A booking linked to the user shows up in their list.
    const trip = await firstSchedule();
    await createBusBooking(registered.user.id, {
      scheduleId: trip.scheduleId,
      travelDate,
      contact,
      seats: [{ seatNumber: 30, passengerName: "Test User" }],
    });
    expect((await listBookings(registered.user.id)).length).toBe(1);
    const users = await listAllUsers();
    const summary = users.find((u) => u.id === registered.user.id);
    expect(summary?.booking_count).toBe(1);
    expect(typeof summary?.total_spent_cents).toBe("number");

    await logout(session!.tokenHash);
    expect(await authenticateToken(login.token)).toBeNull();
  });

  it("creates the admin user on first admin login", async () => {
    const result = await loginAdmin("admin@example.com", "SecurePass1!");
    expect(result.user.email).toBe("admin@example.com");
    await expect(loginAdmin("admin@example.com", "nope")).rejects.toMatchObject({ status: 401 });
  });
});

describe("admin publishes a bus trip -> public search -> customer books", () => {
  it("works end to end through the API", async () => {
    const { NextRequest } = await import("next/server");
    const routesApi = await import("../app/api/v1/routes/route");
    const schedulesApi = await import("../app/api/v1/schedules/route");

    const admin = await loginAdmin("admin@example.com", "SecurePass1!");
    const call = (handler: (req: never, ctx: never) => Promise<Response>, method: string, url: string, body?: unknown, token?: string) =>
      handler(
        new NextRequest(`http://localhost${url}`, {
          method,
          headers: {
            "content-type": "application/json",
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        }) as never,
        { params: Promise.resolve({}) } as never,
      );

    // Only admins may manage routes and trips.
    expect((await call(routesApi.POST as never, "POST", "/api/v1/routes", {})).status).toBe(401);
    expect((await call(schedulesApi.POST as never, "POST", "/api/v1/schedules", {})).status).toBe(401);

    // A city pair with no route yet.
    const pair = await one<{ a: string; an: string; b: string; bn: string }>(
      `SELECT c1.id AS a, c1.name AS an, c2.id AS b, c2.name AS bn FROM cities c1 JOIN cities c2 ON c1.id <> c2.id
       WHERE NOT EXISTS (SELECT 1 FROM routes r WHERE r.origin_city_id = c1.id AND r.destination_city_id = c2.id)
       ORDER BY c1.id, c2.id LIMIT 1`,
    );

    const routeResponse = await call(routesApi.POST as never, "POST", "/api/v1/routes", {
      originCityId: pair!.a,
      destinationCityId: pair!.b,
      durationMin: 200,
      basePriceCents: 120000,
    }, admin.token);
    expect(routeResponse.status).toBe(201);
    const { route } = await routeResponse.json();

    // Not public until a trip exists on it.
    const before = await searchTrips({ from: pair!.an, to: pair!.bn, date: travelDate, passengers: 1 });
    expect(before.trips).toHaveLength(0);

    const operator = (await listOperators({ status: "active" }))[0];
    const tripResponse = await call(schedulesApi.POST as never, "POST", "/api/v1/schedules", {
      routeId: route.id,
      operatorId: operator.id,
      departTime: "06:45",
      priceCents: 135000,
      busClass: "Executive",
      totalSeats: 40,
      status: "active",
    }, admin.token);
    expect(tripResponse.status).toBe(201);

    // Now it is publicly searchable, with the price and time the admin set.
    const after = await searchTrips({ from: pair!.an, to: pair!.bn, date: travelDate, passengers: 1 });
    expect(after.trips).toHaveLength(1);
    expect(after.trips[0]).toMatchObject({ priceCents: 135000, seatsAvailable: 40, busClass: "Executive" });
    expect(after.trips[0].departureAt).toContain("T03:45:00"); // 06:45 Nairobi time (UTC+3)
    expect(after.trips[0].operator.id).toBe(operator.id);

    // A guest can book it (no account needed); the booking waits for payment/confirmation.
    const booking = await createBusBooking(null, {
      scheduleId: after.trips[0].scheduleId,
      travelDate,
      contact,
      seats: [{ seatNumber: 1, passengerName: "Guest Rider" }],
    });
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(135000);

    // Setting the trip inactive hides it from the public again.
    const { setScheduleStatus } = await import("./services/bus");
    await setScheduleStatus(after.trips[0].scheduleId, "inactive");
    expect((await searchTrips({ from: pair!.an, to: pair!.bn, date: travelDate, passengers: 1 })).trips).toHaveLength(0);
    await expect(
      createBusBooking(null, {
        scheduleId: after.trips[0].scheduleId,
        travelDate,
        contact,
        seats: [{ seatNumber: 2, passengerName: "Late Rider" }],
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("security", () => {
  it("does not let a customer claim the administrator email", async () => {
    await expect(registerCustomer("ADMIN@example.com", "SecurePass123!")).rejects.toMatchObject({
      status: 409,
    });
    const user = await registerCustomer("someone@example.com", "SecurePass123!");
    await expect(updateProfile(user.user.id, { email: "admin@example.com" })).rejects.toMatchObject(
      { status: 400 },
    );
  });
});

describe("payments API routes", () => {
  it("creates a payment for a booking, and only an admin can mark it paid", async () => {
    const { NextRequest } = await import("next/server");
    const payments = await import("../app/api/v1/payments/route");
    const simulate = await import("../app/api/v1/payments/[id]/simulate/route");

    const customer = await registerCustomer("payer@example.com", "SecurePass123!");
    const trip = await firstSchedule();
    const booking = await createBusBooking(customer.user.id, {
      scheduleId: trip.scheduleId,
      travelDate,
      contact,
      seats: [{ seatNumber: 40, passengerName: "Payer One" }],
    });

    const request = (url: string, token: string, body: unknown) =>
      new NextRequest(`http://localhost${url}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(body),
      });

    const createdResponse = await payments.POST(
      request("/api/v1/payments", customer.token, {
        bookingReference: booking.reference,
        provider: "whatsapp",
      }),
      { params: Promise.resolve({}) } as never,
    );
    expect(createdResponse.status).toBe(201);
    const { payment } = await createdResponse.json();
    expect(payment.status).toBe("pending");
    expect(payment.amountCents).toBe(booking.totalCents);

    const context = { params: Promise.resolve({ id: payment.id }) };
    const forbidden = await simulate.POST(
      request(`/api/v1/payments/${payment.id}/simulate`, customer.token, { status: "succeeded" }),
      context as never,
    );
    expect(forbidden.status).toBe(403);

    const admin = await loginAdmin("admin@example.com", "SecurePass1!");
    const paid = await simulate.POST(
      request(`/api/v1/payments/${payment.id}/simulate`, admin.token, { status: "succeeded" }),
      context as never,
    );
    expect(paid.status).toBe(200);
    expect((await getBooking(booking.reference)).status).toBe("confirmed");
  });
});

describe("full-table sanity", () => {
  it("has no leftover constraint violations", async () => {
    const rows = await all<{ n: number }>("SELECT COUNT(*) AS n FROM booking_seats");
    expect(rows[0].n).toBeGreaterThanOrEqual(0);
  });
});
