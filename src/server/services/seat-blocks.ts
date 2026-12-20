import { all, newId, nowIso, one, run, transaction } from "../db";
import { badRequest, conflict, notFound } from "../http";
import { requireTravelDate, getSchedule } from "./bus";
import { ADMIN_SEAT_BLOCK_NOTE, generateReference } from "./bookings";
import { expireStaleBookings } from "./maintenance";

export type SeatState = "available" | "blocked" | "booked" | "held";

export type SeatMap = {
  scheduleId: string;
  travelDate: string;
  totalSeats: number;
  seats: { seatNumber: number; state: SeatState }[];
  summary: {
    available: number;
    /** Seats the administrator has blocked. */
    blocked: number;
    /** Seats in a confirmed customer booking. */
    booked: number;
    /** Seats in a pending customer booking that is still inside its payment window. */
    held: number;
    occupied: number;
    occupiedPercent: number;
  };
};

type SeatRow = { seat_number: number; status: string; notes: string | null };

function stateOf(row: SeatRow): SeatState {
  if (row.notes === ADMIN_SEAT_BLOCK_NOTE) return "blocked";
  return row.status === "confirmed" ? "booked" : "held";
}

async function loadScheduleOrThrow(scheduleId: string) {
  const schedule = await getSchedule(scheduleId);
  if (!schedule) throw notFound("Schedule not found.");
  return schedule;
}

export async function getSeatMap(scheduleId: string, date: string): Promise<SeatMap> {
  const travelDate = requireTravelDate(date);
  const schedule = await loadScheduleOrThrow(scheduleId);
  await expireStaleBookings();

  const rows = await all<SeatRow>(
    `SELECT bs.seat_number, b.status, b.notes
       FROM booking_seats bs
       JOIN bookings b ON b.id = bs.booking_id
      WHERE bs.schedule_id = ? AND bs.travel_date = ?`,
    scheduleId,
    travelDate,
  );
  const byNumber = new Map(rows.map((row) => [Number(row.seat_number), stateOf(row)]));

  const seats: SeatMap["seats"] = [];
  const counts = { blocked: 0, booked: 0, held: 0 };
  for (let seatNumber = 1; seatNumber <= schedule.total_seats; seatNumber += 1) {
    const state = byNumber.get(seatNumber) ?? "available";
    if (state !== "available") counts[state] += 1;
    seats.push({ seatNumber, state });
  }
  const occupied = counts.blocked + counts.booked + counts.held;
  return {
    scheduleId,
    travelDate,
    totalSeats: schedule.total_seats,
    seats,
    summary: {
      available: schedule.total_seats - occupied,
      ...counts,
      occupied,
      occupiedPercent: schedule.total_seats ? Math.round((occupied / schedule.total_seats) * 100) : 0,
    },
  };
}

/**
 * Picks `count` seats from `pool` spread evenly front to back: the pool is cut into `count`
 * equal slices and one seat is drawn at random from each slice, so the occupied seats never
 * bunch up in one corner of the bus and rarely sit next to each other.
 */
export function pickSpreadSeats(pool: number[], count: number, random: () => number = Math.random): number[] {
  const sorted = [...pool].sort((a, b) => a - b);
  if (count <= 0) return [];
  if (count >= sorted.length) return sorted;

  const picked: number[] = [];
  for (let slice = 0; slice < count; slice += 1) {
    const start = Math.floor((slice * sorted.length) / count);
    const end = Math.floor(((slice + 1) * sorted.length) / count);
    const index = start + Math.min(end - start - 1, Math.floor(random() * (end - start)));
    picked.push(sorted[index]);
  }
  return picked;
}

type Decide = (context: { totalSeats: number; takenByCustomers: Set<number> }) => number[];

/**
 * Replaces the administrator's blocked seats for one trip and date with `decide(...)`'s answer.
 * Runs inside a lock on the schedule so it cannot race with a customer booking the same seat.
 */
async function replaceBlockedSeats(scheduleId: string, travelDate: string, decide: Decide): Promise<void> {
  const schedule = await loadScheduleOrThrow(scheduleId);
  await expireStaleBookings();

  await transaction(async () => {
    await one("SELECT id FROM schedules WHERE id = ? FOR UPDATE", scheduleId);

    const rows = await all<SeatRow & { booking_id: string }>(
      `SELECT bs.seat_number, b.status, b.notes, b.id AS booking_id
         FROM booking_seats bs
         JOIN bookings b ON b.id = bs.booking_id
        WHERE bs.schedule_id = ? AND bs.travel_date = ?`,
      scheduleId,
      travelDate,
    );

    const currentlyBlocked = new Set<number>();
    const takenByCustomers = new Set<number>();
    let blockBookingId: string | null = null;
    for (const row of rows) {
      if (row.notes === ADMIN_SEAT_BLOCK_NOTE) {
        currentlyBlocked.add(Number(row.seat_number));
        blockBookingId = row.booking_id;
      } else {
        takenByCustomers.add(Number(row.seat_number));
      }
    }

    const desired = new Set(decide({ totalSeats: schedule.total_seats, takenByCustomers }));
    const clash = [...desired].filter((seat) => takenByCustomers.has(seat));
    if (clash.length > 0) {
      throw conflict(
        "seat_unavailable",
        `Seat${clash.length === 1 ? "" : "s"} ${clash.sort((a, b) => a - b).join(", ")} already ${
          clash.length === 1 ? "belongs" : "belong"
        } to a customer booking and cannot be blocked.`,
        { seats: clash },
      );
    }

    const toRemove = [...currentlyBlocked].filter((seat) => !desired.has(seat));
    const toAdd = [...desired].filter((seat) => !currentlyBlocked.has(seat));

    if (blockBookingId && toRemove.length > 0) {
      await run(
        `DELETE FROM booking_seats WHERE booking_id = ? AND seat_number IN (${toRemove.map(() => "?").join(", ")})`,
        blockBookingId,
        ...toRemove,
      );
    }

    if (desired.size === 0) {
      if (blockBookingId) await run("DELETE FROM bookings WHERE id = ?", blockBookingId);
      return;
    }

    const now = nowIso();
    if (!blockBookingId) {
      blockBookingId = newId();
      await run(
        `INSERT INTO bookings
           (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone,
            contact_email, notes, expires_at, confirmed_at, cancelled_at, created_at, updated_at)
         VALUES (?, ?, NULL, 'bus', 'confirmed', ?, 0, 'Admin seat block', '-', NULL, ?, NULL, ?, NULL, ?, ?)`,
        blockBookingId,
        await generateReference(),
        schedule.currency,
        ADMIN_SEAT_BLOCK_NOTE,
        now,
        now,
        now,
      );
    } else if (toAdd.length > 0 || toRemove.length > 0) {
      await run("UPDATE bookings SET updated_at = ? WHERE id = ?", now, blockBookingId);
    }

    for (const seatNumber of toAdd) {
      await run(
        `INSERT INTO booking_seats
           (id, booking_id, schedule_id, travel_date, seat_number, passenger_name, passenger_phone, price_cents)
         VALUES (?, ?, ?, ?, ?, 'Admin block', NULL, 0)`,
        newId(),
        blockBookingId,
        scheduleId,
        travelDate,
        seatNumber,
      );
    }
  });
}

function requireSeatNumbers(seats: unknown, totalSeats: number): number[] {
  if (!Array.isArray(seats)) throw badRequest('"seats" must be a list of seat numbers.', { field: "seats" });
  const numbers = seats.map((value) => Number(value));
  const invalid = numbers.find((value) => !Number.isInteger(value) || value < 1 || value > totalSeats);
  if (invalid !== undefined) {
    throw badRequest(`Seat numbers must be whole numbers from 1 to ${totalSeats}.`, { field: "seats" });
  }
  return [...new Set(numbers)];
}

/** Marks exactly these seats as blocked for the trip and date (an empty list clears the blocks). */
export async function setBlockedSeats(scheduleId: string, date: string, seats: unknown): Promise<SeatMap> {
  const travelDate = requireTravelDate(date);
  const schedule = await loadScheduleOrThrow(scheduleId);
  const wanted = requireSeatNumbers(seats, schedule.total_seats);
  await replaceBlockedSeats(scheduleId, travelDate, () => wanted);
  return await getSeatMap(scheduleId, travelDate);
}

/**
 * Fills the bus to `percent` full. Seats already taken by customers count toward the target, and
 * the administrator's previous blocks are replaced, so running it again just re-rolls the pattern.
 */
export async function blockSeatsByPercent(
  scheduleId: string,
  date: string,
  percent: unknown,
  random: () => number = Math.random,
): Promise<SeatMap> {
  const travelDate = requireTravelDate(date);
  const value = Number(percent);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw badRequest('"percent" must be a number between 0 and 100.', { field: "percent" });
  }

  await replaceBlockedSeats(scheduleId, travelDate, ({ totalSeats, takenByCustomers }) => {
    const target = Math.round((totalSeats * value) / 100);
    const needed = Math.max(0, target - takenByCustomers.size);
    const free: number[] = [];
    for (let seat = 1; seat <= totalSeats; seat += 1) {
      if (!takenByCustomers.has(seat)) free.push(seat);
    }
    return pickSpreadSeats(free, needed, random);
  });
  return await getSeatMap(scheduleId, travelDate);
}

