import { all, nowIso, run, transaction } from "../db";

/**
 * Releases inventory held by bookings whose payment window has passed.
 * Bus seat reservations are deleted so the seats can be sold again; hotel
 * availability is derived from booking status, so updating the status is enough.
 */
export async function expireStaleBookings(): Promise<number> {
  const now = nowIso();
  const stale = await all<{ id: string }>(
    "SELECT id FROM bookings WHERE status = 'pending' AND expires_at IS NOT NULL AND expires_at <= ?",
    now,
  );
  if (stale.length === 0) return 0;

  await transaction(async () => {
    for (const booking of stale) {
      await run(
        "UPDATE bookings SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'pending'",
        now,
        booking.id,
      );
      await run("DELETE FROM booking_seats WHERE booking_id = ?", booking.id);
      await run(
        "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
        "Booking expired before payment was completed.",
        now,
        booking.id,
      );
    }
  });

  return stale.length;
}
