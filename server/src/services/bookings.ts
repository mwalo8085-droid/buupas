import { pool, nowIso } from "../db";

export async function confirmAdminBooking(reference: string): Promise<void> {
  await pool.query(
    "UPDATE bookings SET status = 'confirmed', confirmed_at = $1, updated_at = $1 WHERE id = $2 AND status = 'pending'",
    [nowIso(), reference]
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

export async function listAdminBookings(filters?: any): Promise<any> {
  const result = await pool.query("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100");
  return result.rows;
}
