/**
 * Admin seat blocking, against real Postgres (PGlite): the blocked seats must behave exactly like
 * sold seats for customers, stay out of booking lists, and never override a customer's seat.
 */
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";

import { resetTestDatabase } from "../test/pg-shim";
import { createPool, one } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import { createBusBooking, listAdminBookings } from "./services/bookings";
import { getTrip, searchTrips } from "./services/bus";
import { blockSeatsByPercent, getSeatMap, pickSpreadSeats, setBlockedSeats } from "./services/seat-blocks";

const travelDate = addDays(todayInNairobi(), 4);
let scheduleId = "";
let totalSeats = 0;

beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(createPool("unpooled"), { seed: "force" });
  const trips = (await searchTrips({ from: "Nairobi", to: "Nakuru", date: travelDate, passengers: 1 })).trips;
  scheduleId = trips[0].scheduleId;
  totalSeats = trips[0].totalSeats;
});

const guest = { name: "Jane Doe", phone: "0712345678" };

describe("pickSpreadSeats", () => {
  it("spreads picks evenly instead of clustering", () => {
    const pool = Array.from({ length: 40 }, (_, i) => i + 1);
    for (let run = 0; run < 50; run += 1) {
      const picked = pickSpreadSeats(pool, 10);
      expect(new Set(picked).size).toBe(10);
      // One seat per block of four consecutive seats, so no two picks are ever in the same row.
      picked.forEach((seat, index) => {
        expect(seat).toBeGreaterThan(index * 4);
        expect(seat).toBeLessThanOrEqual((index + 1) * 4);
      });
    }
  });

  it("returns everything when asked for at least the whole pool", () => {
    expect(pickSpreadSeats([3, 1, 2], 5)).toEqual([1, 2, 3]);
    expect(pickSpreadSeats([1, 2], 0)).toEqual([]);
  });
});

describe("admin seat blocking", () => {
  it("blocks chosen seats so customers cannot take them", async () => {
    const map = await setBlockedSeats(scheduleId, travelDate, [1, 2, 10]);
    expect(map.summary.blocked).toBe(3);
    expect(map.seats[0].state).toBe("blocked");

    const trip = await getTrip(scheduleId, travelDate);
    expect(trip.bookedSeats).toEqual(expect.arrayContaining([1, 2, 10]));
    expect(trip.seatsAvailable).toBe(totalSeats - 3);

    await expect(
      createBusBooking(null, {
        scheduleId,
        travelDate,
        seats: [{ seatNumber: 2, passengerName: "Jane Doe" }],
        contact: guest,
      }),
    ).rejects.toMatchObject({ code: "seat_unavailable" });
  });

  it("hides the blocks from the admin booking list", async () => {
    const list = await listAdminBookings({ pageSize: 100 });
    expect(list.bookings.some((booking) => booking.contactName === "Admin seat block")).toBe(false);
  });

  it("edits the block set: adds, removes, and releases when empty", async () => {
    expect((await setBlockedSeats(scheduleId, travelDate, [2, 3])).summary.blocked).toBe(2);
    expect((await getTrip(scheduleId, travelDate)).bookedSeats).toEqual([2, 3]);

    const cleared = await setBlockedSeats(scheduleId, travelDate, []);
    expect(cleared.summary.occupied).toBe(0);
    expect(
      (await one<{ n: number }>("SELECT COUNT(*) AS n FROM bookings WHERE notes = '__admin_seat_block__'"))?.n,
    ).toBe(0);
  });

  it("never blocks a seat a customer already holds", async () => {
    await createBusBooking(null, {
      scheduleId,
      travelDate,
      seats: [{ seatNumber: 5, passengerName: "Jane Doe" }],
      contact: guest,
    });
    await expect(setBlockedSeats(scheduleId, travelDate, [4, 5])).rejects.toMatchObject({ code: "seat_unavailable" });
    expect((await getSeatMap(scheduleId, travelDate)).seats[4].state).toBe("held");
  });

  it("fills to a percentage, counting customer seats, spread out, and re-rolls on repeat", async () => {
    const first = await blockSeatsByPercent(scheduleId, travelDate, 50);
    const target = Math.round(totalSeats * 0.5);
    expect(first.summary.occupied).toBe(target);
    expect(first.summary.held).toBe(1);
    expect(first.seats[4].state).toBe("held");

    const blocked = first.seats.filter((seat) => seat.state === "blocked").map((seat) => seat.seatNumber);
    // Balanced front to back, and no row is filled solid.
    const front = blocked.filter((seat) => seat <= totalSeats / 2).length;
    expect(Math.abs(front - (blocked.length - front))).toBeLessThanOrEqual(3);
    const perRow = new Map<number, number>();
    blocked.forEach((seat) => perRow.set(Math.ceil(seat / 4), (perRow.get(Math.ceil(seat / 4)) ?? 0) + 1));
    expect(Math.max(...perRow.values())).toBeLessThanOrEqual(3);

    const second = await blockSeatsByPercent(scheduleId, travelDate, 20);
    expect(second.summary.occupied).toBe(Math.round(totalSeats * 0.2));

    const none = await blockSeatsByPercent(scheduleId, travelDate, 0);
    expect(none.summary.blocked).toBe(0);
    expect(none.summary.held).toBe(1);
  });

  it("rejects bad input", async () => {
    await expect(blockSeatsByPercent(scheduleId, travelDate, 101)).rejects.toMatchObject({ status: 400 });
    await expect(setBlockedSeats(scheduleId, travelDate, [0])).rejects.toMatchObject({ status: 400 });
    await expect(setBlockedSeats(scheduleId, travelDate, [totalSeats + 1])).rejects.toMatchObject({ status: 400 });
    await expect(getSeatMap("missing", travelDate)).rejects.toMatchObject({ status: 404 });
  });

  it("fills a bus to 100%", async () => {
    const full = await blockSeatsByPercent(scheduleId, travelDate, 100);
    expect(full.summary.available).toBe(0);
    expect(full.summary.occupiedPercent).toBe(100);
  });
});
