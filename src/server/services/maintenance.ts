import { all, nowIso, run, sqliteToPostgres, transaction } from "../db-pg";
import type { PoolClient } from "pg";

/**
 * Releases inventory held by bookings whose payment window has passed.
 * Bus seat reservations are deleted so the seats can be sold again; hotel
 * availability is derived from booking status, so updating the status is enough.
 */
export async function expireStaleBookings(): Promise<number> {
  const now = nowIso();

  return transaction(async (client: PoolClient) => {
    // Advisory lock prevents concurrent expiry processing across instances
    const lockResult = await client.query(
      "SELECT pg_try_advisory_xact_lock(2345678901) AS acquired",
    );
    if (!lockResult.rows[0]?.acquired) {
      return 0;
    }

    const stale = await all<{ id: string }>(
      `SELECT id FROM bookings WHERE status = 'pending' AND expires_at IS NOT NULL AND expires_at <= ? FOR UPDATE SKIP LOCKED`,
      now,
    );
    if (stale.length === 0) return 0;

    for (const booking of stale) {
      await client.query(
        sqliteToPostgres(
          "UPDATE bookings SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'pending'",
        ),
        [now, booking.id],
      );
      await client.query(
        sqliteToPostgres("DELETE FROM booking_seats WHERE booking_id = ?"),
        [booking.id],
      );
      await client.query(
        sqliteToPostgres(
          "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
        ),
        ["Booking expired before payment was completed.", now, booking.id],
      );
    }
    return stale.length;
  });
}
