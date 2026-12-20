-- BuuPass database update. Safe to run more than once.
-- Neon dashboard -> your project -> SQL Editor -> paste all of this -> Run.

-- 1) Train bookings -------------------------------------------------------------------------

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS access_token_hash TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_by TEXT;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_product_type_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_product_type_check
  CHECK (product_type IN ('bus', 'hotel', 'train'));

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

-- 2) Admin seat blocking for buses (applies to every day of a schedule) --------------------

CREATE TABLE IF NOT EXISTS schedule_seat_blocks (
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  seat_number INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (schedule_id, seat_number)
);

-- Removes the per-date blocks from the first version of this feature, if you created any.
DELETE FROM bookings WHERE notes = '__admin_seat_block__';
