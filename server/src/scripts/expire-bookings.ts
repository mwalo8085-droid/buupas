#!/usr/bin/env ts-node
/**
 * Booking expiry maintenance script.
 *
 * Expires eligible pending bookings whose expires_at has passed, releasing
 * their held seats. Safe to run repeatedly; designed to be invoked by a cron
 * job or process manager (e.g. every minute).
 *
 * Usage:
 *   DATABASE_URL=postgresql://... npx ts-node server/src/scripts/expire-bookings.ts
 *
 * Environment variables:
 *   DATABASE_URL   (required) PostgreSQL connection string
 */

import { expirePendingBookings } from "../services/bookings";

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  try {
    const expired = await expirePendingBookings();
    console.log(`Expired ${expired} pending booking(s).`);
  } catch (error) {
    console.error("Expiry job failed:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
