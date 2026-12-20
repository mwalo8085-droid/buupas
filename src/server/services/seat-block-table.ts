import { all, run } from "../db";

/**
 * Seats an administrator blocks for a bus schedule. Schedules run every day, so a block applies
 * to every travel date: those seats are always shown as taken and cannot be booked.
 *
 * The table is also created by migration 0004. Creating it here as well (once per server
 * instance, `IF NOT EXISTS`) means a deploy never breaks seat selection if the migration has not
 * been run in the database yet.
 */
const globalForTable = globalThis as unknown as { __buupassSeatBlocksReady?: Promise<void> };

export function ensureSeatBlocksTable(): Promise<void> {
  if (!globalForTable.__buupassSeatBlocksReady) {
    globalForTable.__buupassSeatBlocksReady = (async () => {
      await run(`CREATE TABLE IF NOT EXISTS schedule_seat_blocks (
        schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
        seat_number INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (schedule_id, seat_number)
      )`);
      // Removes the per-date blocks of the first version of this feature.
      await run("DELETE FROM bookings WHERE notes = '__admin_seat_block__'");
    })().catch((error) => {
      globalForTable.__buupassSeatBlocksReady = undefined;
      throw error;
    });
  }
  return globalForTable.__buupassSeatBlocksReady;
}

export async function getBlockedSeatNumbers(scheduleId: string): Promise<number[]> {
  await ensureSeatBlocksTable();
  const rows = await all<{ seat_number: number }>(
    "SELECT seat_number FROM schedule_seat_blocks WHERE schedule_id = ? ORDER BY seat_number",
    scheduleId,
  );
  return rows.map((row) => Number(row.seat_number));
}

/** Which of `seatNumbers` are blocked for the schedule. */
export async function blockedAmong(scheduleId: string, seatNumbers: number[]): Promise<number[]> {
  if (seatNumbers.length === 0) return [];
  await ensureSeatBlocksTable();
  const rows = await all<{ seat_number: number }>(
    `SELECT seat_number FROM schedule_seat_blocks
      WHERE schedule_id = ? AND seat_number IN (${seatNumbers.map(() => "?").join(", ")})`,
    scheduleId,
    ...seatNumbers,
  );
  return rows.map((row) => Number(row.seat_number));
}

