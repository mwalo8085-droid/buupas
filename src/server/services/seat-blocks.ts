import { all, nowIso, one, run, transaction } from "../db";
import { badRequest, notFound } from "../http";
import { getSchedule } from "./bus";
import { ensureSeatBlocksTable, getBlockedSeatNumbers } from "./seat-block-table";

export type SeatBlockMap = {
  scheduleId: string;
  totalSeats: number;
  seats: { seatNumber: number; blocked: boolean }[];
  blockedCount: number;
  blockedPercent: number;
};

async function loadScheduleOrThrow(scheduleId: string) {
  const schedule = await getSchedule(scheduleId);
  if (!schedule) throw notFound("Schedule not found.");
  return schedule;
}

export async function getSeatBlocks(scheduleId: string): Promise<SeatBlockMap> {
  const schedule = await loadScheduleOrThrow(scheduleId);
  const blocked = new Set(await getBlockedSeatNumbers(scheduleId));
  const seats = Array.from({ length: schedule.total_seats }, (_, index) => ({
    seatNumber: index + 1,
    blocked: blocked.has(index + 1),
  }));
  return {
    scheduleId,
    totalSeats: schedule.total_seats,
    seats,
    blockedCount: blocked.size,
    blockedPercent: schedule.total_seats ? Math.round((blocked.size / schedule.total_seats) * 100) : 0,
  };
}

/** Number of blocked seats for every schedule that has any (for the admin schedules list). */
export async function listSeatBlockCounts(): Promise<Record<string, number>> {
  await ensureSeatBlocksTable();
  const rows = await all<{ schedule_id: string; n: number }>(
    "SELECT schedule_id, COUNT(*) AS n FROM schedule_seat_blocks GROUP BY schedule_id",
  );
  return Object.fromEntries(rows.map((row) => [row.schedule_id, Number(row.n)]));
}

/**
 * Picks `count` seats from `pool` spread evenly front to back: the pool is cut into `count`
 * equal slices and one seat is drawn at random from each slice, so the chosen seats never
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

function requireSeatNumbers(seats: unknown, totalSeats: number): number[] {
  if (!Array.isArray(seats)) throw badRequest('"seats" must be a list of seat numbers.', { field: "seats" });
  const numbers = seats.map((value) => Number(value));
  const invalid = numbers.find((value) => !Number.isInteger(value) || value < 1 || value > totalSeats);
  if (invalid !== undefined) {
    throw badRequest(`Seat numbers must be whole numbers from 1 to ${totalSeats}.`, { field: "seats" });
  }
  return [...new Set(numbers)].sort((a, b) => a - b);
}

async function replaceBlocks(scheduleId: string, seats: number[]): Promise<void> {
  await ensureSeatBlocksTable();
  await transaction(async () => {
    await one("SELECT id FROM schedules WHERE id = ? FOR UPDATE", scheduleId);
    await run("DELETE FROM schedule_seat_blocks WHERE schedule_id = ?", scheduleId);
    const now = nowIso();
    for (const seatNumber of seats) {
      await run(
        "INSERT INTO schedule_seat_blocks (schedule_id, seat_number, created_at) VALUES (?, ?, ?)",
        scheduleId,
        seatNumber,
        now,
      );
    }
  });
}

/** Blocks exactly these seats on every day (an empty list releases them all). */
export async function setBlockedSeats(scheduleId: string, seats: unknown): Promise<SeatBlockMap> {
  const schedule = await loadScheduleOrThrow(scheduleId);
  await replaceBlocks(scheduleId, requireSeatNumbers(seats, schedule.total_seats));
  return await getSeatBlocks(scheduleId);
}

/** Blocks `percent` of the seats, picked at random but spread evenly; replaces earlier blocks. */
export async function blockSeatsByPercent(
  scheduleId: string,
  percent: unknown,
  random: () => number = Math.random,
): Promise<SeatBlockMap> {
  const schedule = await loadScheduleOrThrow(scheduleId);
  const value = Number(percent);
  if (percent === "" || percent === null || !Number.isFinite(value) || value < 0 || value > 100) {
    throw badRequest('"percent" must be a number between 0 and 100.', { field: "percent" });
  }
  const target = Math.round((schedule.total_seats * value) / 100);
  const all = Array.from({ length: schedule.total_seats }, (_, index) => index + 1);
  await replaceBlocks(scheduleId, pickSpreadSeats(all, target, random));
  return await getSeatBlocks(scheduleId);
}
