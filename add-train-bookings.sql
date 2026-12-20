-- Train bookings (paid through WhatsApp, like buses).
-- Safe to run more than once. In the migration list this is "0003_train_bookings".

-- Columns the booking code already writes (no-op if you have them).
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS access_token_hash TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_by TEXT;

-- A booking can now be for a train as well as a bus or hotel.
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_product_type_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_product_type_check
  CHECK (product_type IN ('bus', 'hotel', 'train'));

-- One row per train seat that is held or sold. The UNIQUE constraint is what stops two
-- customers from taking the same seat on the same train and date.
CREATE TABLE IF NOT EXISTS train_booking_seats (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  train_schedule_id TEXT NOT NULL REFERENCES train_schedules(id),
  travel_date TEXT NOT NULL,
  seat_number INTEGER NOT NULL,
  passenger_name TEXT NOT NULL,
  passenger_phone TEXT,
  price_cents INTEGER NOT NULL,
  UNIQUE (train_schedule_id, travel_date, seat_number)
);
CREATE INDEX IF NOT EXISTS idx_train_booking_seats_booking ON train_booking_seats(booking_id);
