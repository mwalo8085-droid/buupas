import { pool, nowIso, transaction } from "../db";
import type { PoolClient } from "pg";

export async function confirmAdminBooking(reference: string, confirmedBy: string | null): Promise<void> {
  await pool.query(
    "UPDATE bookings SET status = 'confirmed', confirmed_at = $1, confirmed_by = $2, updated_at = $1 WHERE id = $3 AND status = 'pending'",
    [nowIso(), confirmedBy, reference]
  );
}

export async function cancelAdminBooking(reference: string): Promise<void> {
  const now = nowIso();
  await pool.query(
    "UPDATE bookings SET status = 'cancelled', cancelled_at = $1, updated_at = $1 WHERE id = $2 AND status != 'cancelled'",
    [now, reference]
  );
  await pool.query("DELETE FROM booking_seats WHERE booking_id = $1", [reference]);
}

/**
 * Expire eligible pending bookings whose expires_at has passed.
 *
 * Uses a PostgreSQL advisory lock and row-level locking to prevent duplicate
 * processing across multiple backend instances and to avoid racing with admin
 * payment confirmation. Safe to run repeatedly.
 *
 * Returns the number of bookings expired.
 */
export async function expirePendingBookings(): Promise<number> {
  const now = nowIso();

  return transaction(async (client: PoolClient) => {
    // Use an advisory lock to prevent concurrent expiry runs across instances.
    // pg_try_advisory_xact_lock is transaction-scoped, so it is held for the
    // entire expiry operation.
    const lockResult = await client.query(
      "SELECT pg_try_advisory_xact_lock(2345678901) AS acquired"
    );
    if (!lockResult.rows[0]?.acquired) {
      // Another instance holds the lock; skip this run.
      return 0;
    }

    // Find pending bookings past their expiry, locking rows to prevent races
    // with admin confirmation. The FOR UPDATE SKIP LOCKED clause lets concurrent
    // instances skip rows already being processed by another instance.
    const expired = await client.query(
      `UPDATE bookings
       SET status = 'expired', cancelled_at = $1, updated_at = $1
       WHERE id IN (
         SELECT b.id FROM bookings b
         WHERE b.status = 'pending'
           AND b.expires_at IS NOT NULL
           AND b.expires_at < $1
       FOR UPDATE SKIP LOCKED
       )
       RETURNING id`,
      [now]
    );

    const expiredIds = expired.rows.map((row) => row.id);

    // Release seats held by expired bookings.
    for (const bookingId of expiredIds) {
      await client.query("DELETE FROM booking_seats WHERE booking_id = $1", [bookingId]);
    }

    return expiredIds.length;
  });
}

export async function listAdminBookings(filters?: any): Promise<any> {
  const result = await pool.query("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100");
  return result.rows;
}
