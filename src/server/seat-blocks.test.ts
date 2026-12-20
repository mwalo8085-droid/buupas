/**
 * Admin seat blocking, against real Postgres (PGlite). Schedules run daily, so a block must hold
 * on every travel date, behave like sold seats for customers, and never touch customer bookings.
 */
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";

import { resetTestDatabase } from "../test/pg-shim";
import { createPool, run } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import { createBusBooking } from "./services/bookings";
import { getTrip, searchTrips } from "./services/bus";
import {
  blockSeatsByPercent,
  getSeatBlocks,
  listSeatBlockCounts,
  pickSpreadSeats,
  setBlockedSeats,
} from "./services/seat-blocks";

const dayOne = addDays(todayInNairobi(), 4);
const dayTwo = addDays(todayInNairobi(), 40);
let scheduleId = "";
let totalSeats = 0;

beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(createPool("unpooled"), { seed: "force" });
  const trips = (await searchTrips({ from: "Nairobi", to: "Nakuru", date: dayOne, passengers: 1 })).trips;
  scheduleId = trips[0].scheduleId;
  totalSeats = trips[0].totalSeats;
});

const guest = { name: "Jane Doe", phone: "0712345678" };
const book = (travelDate: string, seat: number) =>
  createBusBooking(null, {
    scheduleId,
    travelDate,
    seats: [{ seatNumber: seat, passengerName: "Jane Doe" }],
    contact: guest,
  });

describe("pickSpreadSeats", () => {
  it("spreads picks evenly instead of clustering", () => {
    const pool = Array.from({ length: 40 }, (_, i) => i + 1);
    for (let run = 0; run < 50; run += 1) {
      const picked = pickSpreadSeats(pool, 10);
      expect(new Set(picked).size).toBe(10);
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

describe("daily admin seat blocking", () => {
  it("blocks chosen seats on every date", async () => {
    const map = await setBlockedSeats(scheduleId, [1, 2, 10]);
    expect(map.blockedCount).toBe(3);

    for (const date of [dayOne, dayTwo]) {
      const trip = await getTrip(scheduleId, date);
      expect(trip.bookedSeats).toEqual([1, 2, 10]);
      expect(trip.seatsAvailable).toBe(totalSeats - 3);
      await expect(book(date, 2)).rejects.toMatchObject({ code: "seat_unavailable", details: { seats: [2] } });
    }
    expect((await listSeatBlockCounts())[scheduleId]).toBe(3);
  });

  it("counts a seat once when it is both blocked and booked on a date", async () => {
    await setBlockedSeats(scheduleId, [6]);
    await book(dayOne, 7);
    await setBlockedSeats(scheduleId, [6, 7]);
    const trip = await getTrip(scheduleId, dayOne);
    expect(trip.bookedSeats).toEqual([6, 7]);
    expect(trip.seatsAvailable).toBe(totalSeats - 2);
  });

  it("still lets customers book unblocked seats", async () => {
    await setBlockedSeats(scheduleId, [1]);
    const booking = await book(dayTwo, 5);
    expect(booking.status).toBe("pending");
    expect((await getTrip(scheduleId, dayTwo)).bookedSeats).toEqual([1, 5]);
  });

  it("releases blocks", async () => {
    const cleared = await setBlockedSeats(scheduleId, []);
    expect(cleared.blockedCount).toBe(0);
    expect((await listSeatBlockCounts())[scheduleId]).toBeUndefined();
  });

  it("fills to a percentage, spread out, and re-rolls on repeat", async () => {
    const first = await blockSeatsByPercent(scheduleId, 50);
    expect(first.blockedCount).toBe(Math.round(totalSeats * 0.5));
    expect(first.blockedPercent).toBeGreaterThanOrEqual(48);

    const blocked = first.seats.filter((seat) => seat.blocked).map((seat) => seat.seatNumber);
    const front = blocked.filter((seat) => seat <= totalSeats / 2).length;
    expect(Math.abs(front - (blocked.length - front))).toBeLessThanOrEqual(3);
    const perRow = new Map<number, number>();
    blocked.forEach((seat) => perRow.set(Math.ceil(seat / 4), (perRow.get(Math.ceil(seat / 4)) ?? 0) + 1));
    expect(Math.max(...perRow.values())).toBeLessThanOrEqual(3);

    expect((await blockSeatsByPercent(scheduleId, 20)).blockedCount).toBe(Math.round(totalSeats * 0.2));
    expect((await blockSeatsByPercent(scheduleId, 0)).blockedCount).toBe(0);
    const full = await blockSeatsByPercent(scheduleId, 100);
    expect(full.blockedCount).toBe(totalSeats);
    expect((await getTrip(scheduleId, dayOne)).seatsAvailable).toBe(0);
  });

  it("rejects bad input", async () => {
    await expect(blockSeatsByPercent(scheduleId, 101)).rejects.toMatchObject({ status: 400 });
    await expect(blockSeatsByPercent(scheduleId, "")).rejects.toMatchObject({ status: 400 });
    await expect(setBlockedSeats(scheduleId, [0])).rejects.toMatchObject({ status: 400 });
    await expect(setBlockedSeats(scheduleId, [totalSeats + 1])).rejects.toMatchObject({ status: 400 });
    await expect(getSeatBlocks("missing")).rejects.toMatchObject({ status: 404 });
  });

  it("creates its own table if the migration was never run", async () => {
    await run("DROP TABLE schedule_seat_blocks");
    (globalThis as { __buupassSeatBlocksReady?: unknown }).__buupassSeatBlocksReady = undefined;
    expect((await getTrip(scheduleId, dayOne)).seatsAvailable).toBeGreaterThanOrEqual(0);
    expect((await setBlockedSeats(scheduleId, [3])).blockedCount).toBe(1);
  });
});
