/**
 * Train booking end to end against real Postgres (PGlite): search, seat map, guest booking with
 * an access token, no double-selling, cancellation and expiry freeing seats, admin confirm.
 */
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";

import { resetTestDatabase } from "../test/pg-shim";
import { createPool, one, run } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import {
  cancelAdminBooking,
  cancelBooking,
  confirmAdminBooking,
  createTrainBooking,
  getAdminBooking,
  getBooking,
  listAdminBookings,
} from "./services/bookings";
import { createTrainSchedule, deleteTrainSchedule, listTrainRoutes } from "./services/bus";
import { expireStaleBookings } from "./services/maintenance";
import {
  getTrainTrip,
  listActiveTrainStations,
  listBookableTrainRoutes,
  searchTrainTrips,
} from "./services/train-trips";

const travelDate = addDays(todayInNairobi(), 5);
const contact = { name: "Jane Doe", phone: "0712345678", email: "jane@example.com" };
let scheduleId = "";

const seatBody = (...numbers: number[]) => ({
  scheduleId,
  travelDate,
  seats: numbers.map((seatNumber) => ({ seatNumber, passengerName: `Passenger ${seatNumber}` })),
  contact,
});

beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(createPool("unpooled"), { seed: "force" });

  const routes = await listTrainRoutes();
  const route = routes.find((item) => item.originName === "Nairobi" && item.destinationName === "Mombasa");
  const operator = await one<{ id: string }>("SELECT id FROM operators WHERE slug = 'modern-coast'");
  const schedule = await createTrainSchedule({
    routeId: route!.id,
    operatorId: operator!.id,
    departTime: "08:00",
    arrivalTime: "16:00",
    durationMin: 480,
    priceCents: 150000,
    trainClass: "economy",
    totalSeats: 40,
  });
  scheduleId = schedule.id;
});

describe("train search options", () => {
  it("offers only station pairs that have a bookable schedule", async () => {
    // Only Nairobi -> Mombasa has a schedule, so Athi River -> Kibwezi must not be offered.
    const routes = await listBookableTrainRoutes();
    expect(routes.map((route) => `${route.fromCode}-${route.toCode}`)).toEqual(["NBO-MBA"]);
    expect(routes[0]).toMatchObject({ fromName: "Nairobi", toName: "Mombasa", fromPriceCents: 150000 });

    await run("UPDATE train_schedules SET status = 'inactive' WHERE id = ?", scheduleId);
    expect(await listBookableTrainRoutes()).toEqual([]);
    await run("UPDATE train_schedules SET status = 'active' WHERE id = ?", scheduleId);
  });
});

describe("train search", () => {
  it("lists active stations and finds the trip by name or code", async () => {
    expect((await listActiveTrainStations()).map((s) => s.code)).toContain("NBO");

    const byName = await searchTrainTrips({ from: "Nairobi", to: "Mombasa", date: travelDate, passengers: 1 });
    expect(byName.trips).toHaveLength(1);
    expect(byName.trips[0]).toMatchObject({ scheduleId, seatsAvailable: 40, priceCents: 150000 });

    const byCode = await searchTrainTrips({ from: "nbo", to: "MBA", date: travelDate, passengers: 2 });
    expect(byCode.trips).toHaveLength(1);

    const reverse = await searchTrainTrips({ from: "Mombasa", to: "Nairobi", date: travelDate, passengers: 1 });
    expect(reverse.trips).toHaveLength(0);

    const unknown = await searchTrainTrips({ from: "Atlantis", to: "Mombasa", date: travelDate, passengers: 1 });
    expect(unknown.from).toBeNull();
    expect(unknown.trips).toEqual([]);
  });

  it("hides inactive schedules", async () => {
    await run("UPDATE train_schedules SET status = 'inactive' WHERE id = ?", scheduleId);
    expect((await searchTrainTrips({ from: "NBO", to: "MBA", date: travelDate, passengers: 1 })).trips).toHaveLength(0);
    await expect(getTrainTrip(scheduleId, travelDate)).rejects.toMatchObject({ status: 404 });
    await run("UPDATE train_schedules SET status = 'active' WHERE id = ?", scheduleId);
  });
});

describe("train booking", () => {
  it("holds seats for a guest and returns an access token", async () => {
    const booking = await createTrainBooking(null, seatBody(3, 4));
    expect(booking.productType).toBe("train");
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(300000);
    expect(booking.accessToken).toMatch(/^bpt_/);
    expect(booking.train).toMatchObject({
      route: { from: "Nairobi", to: "Mombasa" },
      trainClass: "economy",
      operatorName: expect.any(String),
    });
    expect(booking.train?.seats.map((seat) => seat.seatNumber)).toEqual([3, 4]);

    // The booking only opens with its token.
    await expect(getBooking(booking.reference)).rejects.toMatchObject({ status: 401 });
    expect((await getBooking(booking.reference, null, booking.accessToken)).reference).toBe(booking.reference);

    const trip = await getTrainTrip(scheduleId, travelDate);
    expect(trip.bookedSeats).toEqual([3, 4]);
    expect(trip.seatsAvailable).toBe(38);
  });

  it("refuses seats that are already taken, and never half-books", async () => {
    await expect(createTrainBooking(null, seatBody(4, 9))).rejects.toMatchObject({
      code: "seat_unavailable",
      details: { seats: [4] },
    });
    expect((await getTrainTrip(scheduleId, travelDate)).bookedSeats).toEqual([3, 4]);
  });

  it("does not oversell under concurrent requests for the same seat", async () => {
    const results = await Promise.allSettled([
      createTrainBooking(null, seatBody(20)),
      createTrainBooking(null, seatBody(20)),
      createTrainBooking(null, seatBody(20)),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getTrainTrip(scheduleId, travelDate)).bookedSeats).toContain(20);
  });

  it("validates input", async () => {
    await expect(createTrainBooking(null, seatBody(41))).rejects.toMatchObject({ status: 400 });
    await expect(createTrainBooking(null, { ...seatBody(7), contact: { name: "J", phone: "x" } })).rejects.toMatchObject({
      status: 400,
    });
    await expect(createTrainBooking(null, { ...seatBody(7), scheduleId: "nope" })).rejects.toMatchObject({ status: 404 });
    await expect(createTrainBooking(null, { ...seatBody(7), travelDate: "2020-01-01" })).rejects.toMatchObject({
      status: 400,
    });
  });

  it("frees seats when the customer cancels", async () => {
    const booking = await createTrainBooking(null, seatBody(30));
    const cancelled = await cancelBooking(booking.reference, null, booking.accessToken);
    expect(cancelled.status).toBe("cancelled");
    expect((await getTrainTrip(scheduleId, travelDate)).bookedSeats).not.toContain(30);
    // The seat can be sold again.
    await expect(createTrainBooking(null, seatBody(30))).resolves.toMatchObject({ status: "pending" });
  });

  it("frees seats when the payment window passes", async () => {
    const booking = await createTrainBooking(null, seatBody(31));
    await run("UPDATE bookings SET expires_at = ? WHERE reference = ?", "2000-01-01T00:00:00.000Z", booking.reference);
    expect(await expireStaleBookings()).toBeGreaterThanOrEqual(1);
    expect((await getTrainTrip(scheduleId, travelDate)).bookedSeats).not.toContain(31);
    expect((await getBooking(booking.reference, null, booking.accessToken)).status).toBe("expired");
  });
});

describe("train bookings in the admin area", () => {
  it("shows the booking with its route and travel date, and confirms it", async () => {
    const booking = await createTrainBooking(null, seatBody(12));

    const list = await listAdminBookings({ pageSize: 100 });
    const row = list.bookings.find((item) => item.reference === booking.reference);
    expect(row).toMatchObject({ productType: "train", travelDate, routeName: "Nairobi → Mombasa" });

    const filtered = await listAdminBookings({ travelDate, query: booking.reference });
    expect(filtered.total).toBe(1);

    const confirmed = await confirmAdminBooking(booking.reference, null);
    expect(confirmed.status).toBe("confirmed");
    expect((await getAdminBooking(booking.reference))?.status).toBe("confirmed");

    const cancelled = await cancelAdminBooking(booking.reference);
    expect(cancelled.status).toBe("cancelled");
    expect((await getTrainTrip(scheduleId, travelDate)).bookedSeats).not.toContain(12);
  });

  it("will not delete a schedule that still has booked seats", async () => {
    await expect(deleteTrainSchedule(scheduleId)).rejects.toMatchObject({ code: "schedule_has_bookings" });
  });
});
