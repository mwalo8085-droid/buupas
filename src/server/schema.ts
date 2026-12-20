/**
 * PostgreSQL schema for BuuPass (Neon).
 *
 * Migrations are applied in order by `src/server/migrate.ts` and recorded in the
 * `schema_migrations` table, so each one runs exactly once per database.
 * Never edit a migration that has already been deployed; add a new one instead.
 *
 * Timestamps are stored as ISO-8601 TEXT (e.g. 2026-12-17T10:00:00.000Z). This is
 * intentional: the application builds and compares them as strings, which keeps
 * behaviour identical to the previous SQLite implementation.
 */

export type Migration = {
  id: string;
  description: string;
  sql: string;
};

const INITIAL_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  identifier TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_identifier_created ON otp_challenges(identifier, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  county TEXT,
  country TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))
);
CREATE INDEX IF NOT EXISTS idx_cities_status ON cities(status);

CREATE TABLE IF NOT EXISTS operators (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rating DOUBLE PRECISION NOT NULL DEFAULT 0,
  email TEXT,
  phone TEXT,
  address TEXT,
  contact_person TEXT,
  registration_number TEXT,
  logo_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_operators_status ON operators(status);
CREATE INDEX IF NOT EXISTS idx_operators_registration ON operators(registration_number);

CREATE TABLE IF NOT EXISTS routes (
  id TEXT PRIMARY KEY,
  origin_city_id TEXT NOT NULL REFERENCES cities(id),
  destination_city_id TEXT NOT NULL REFERENCES cities(id),
  distance_km INTEGER,
  duration_min INTEGER NOT NULL,
  base_price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  UNIQUE (origin_city_id, destination_city_id)
);
CREATE INDEX IF NOT EXISTS idx_routes_status ON routes(status);

CREATE TABLE IF NOT EXISTS buses (
  id TEXT PRIMARY KEY,
  registration_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  operator_id TEXT NOT NULL REFERENCES operators(id),
  model TEXT NOT NULL DEFAULT '',
  bus_type TEXT NOT NULL DEFAULT 'standard',
  seat_capacity INTEGER NOT NULL DEFAULT 0,
  amenities TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_buses_operator ON buses(operator_id);
CREATE INDEX IF NOT EXISTS idx_buses_status ON buses(status);
CREATE INDEX IF NOT EXISTS idx_buses_registration ON buses(registration_number);

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes(id),
  operator_id TEXT NOT NULL REFERENCES operators(id),
  bus_id TEXT REFERENCES buses(id),
  depart_time TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  bus_class TEXT NOT NULL,
  total_seats INTEGER NOT NULL,
  amenities TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  UNIQUE (route_id, operator_id, depart_time)
);
CREATE INDEX IF NOT EXISTS idx_schedules_route ON schedules(route_id);
CREATE INDEX IF NOT EXISTS idx_schedules_bus ON schedules(bus_id);
CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status);

CREATE TABLE IF NOT EXISTS hotels (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city_id TEXT NOT NULL REFERENCES cities(id),
  address TEXT NOT NULL,
  description TEXT NOT NULL,
  star_rating INTEGER NOT NULL,
  guest_rating DOUBLE PRECISION NOT NULL,
  review_count INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL,
  amenities TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hotels_city ON hotels(city_id);

CREATE TABLE IF NOT EXISTS room_types (
  id TEXT PRIMARY KEY,
  hotel_id TEXT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price_per_night_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  max_adults INTEGER NOT NULL,
  max_children INTEGER NOT NULL,
  total_rooms INTEGER NOT NULL,
  image TEXT
);
CREATE INDEX IF NOT EXISTS idx_room_types_hotel ON room_types(hotel_id);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id),
  product_type TEXT NOT NULL CHECK (product_type IN ('bus', 'hotel')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled', 'expired')),
  currency TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT,
  notes TEXT,
  expires_at TEXT,
  confirmed_at TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_status_expiry ON bookings(status, expires_at);

CREATE TABLE IF NOT EXISTS booking_seats (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  schedule_id TEXT NOT NULL REFERENCES schedules(id),
  travel_date TEXT NOT NULL,
  seat_number INTEGER NOT NULL,
  passenger_name TEXT NOT NULL,
  passenger_phone TEXT,
  price_cents INTEGER NOT NULL,
  UNIQUE (schedule_id, travel_date, seat_number)
);
CREATE INDEX IF NOT EXISTS idx_booking_seats_booking ON booking_seats(booking_id);

CREATE TABLE IF NOT EXISTS booking_rooms (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  room_type_id TEXT NOT NULL REFERENCES room_types(id),
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  rooms INTEGER NOT NULL,
  adults INTEGER NOT NULL,
  children INTEGER NOT NULL,
  nightly_rate_cents INTEGER NOT NULL,
  nights INTEGER NOT NULL,
  subtotal_cents INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_booking_rooms_lookup ON booking_rooms(room_type_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_booking_rooms_booking ON booking_rooms(booking_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('mpesa', 'airtel', 'card', 'whatsapp')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  phone TEXT,
  provider_ref TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

CREATE TABLE IF NOT EXISTS train_stations (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_train_stations_code ON train_stations(code);
CREATE INDEX IF NOT EXISTS idx_train_stations_status ON train_stations(status);

CREATE TABLE IF NOT EXISTS train_routes (
  id TEXT PRIMARY KEY,
  origin_station_id TEXT NOT NULL REFERENCES train_stations(id),
  destination_station_id TEXT NOT NULL REFERENCES train_stations(id),
  distance_km INTEGER,
  duration_min INTEGER NOT NULL,
  base_price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (origin_station_id, destination_station_id)
);
CREATE INDEX IF NOT EXISTS idx_train_routes_origin ON train_routes(origin_station_id);
CREATE INDEX IF NOT EXISTS idx_train_routes_destination ON train_routes(destination_station_id);
CREATE INDEX IF NOT EXISTS idx_train_routes_status ON train_routes(status);

CREATE TABLE IF NOT EXISTS trains (
  id TEXT PRIMARY KEY,
  train_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  operator_id TEXT NOT NULL REFERENCES operators(id),
  train_type TEXT NOT NULL DEFAULT 'inter-county',
  seat_capacity INTEGER NOT NULL DEFAULT 0,
  amenities TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trains_operator ON trains(operator_id);
CREATE INDEX IF NOT EXISTS idx_trains_status ON trains(status);

CREATE TABLE IF NOT EXISTS train_schedules (
  id TEXT PRIMARY KEY,
  train_route_id TEXT NOT NULL REFERENCES train_routes(id),
  operator_id TEXT NOT NULL REFERENCES operators(id),
  train_id TEXT REFERENCES trains(id),
  depart_time TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  train_class TEXT NOT NULL DEFAULT 'standard',
  total_seats INTEGER NOT NULL,
  amenities TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (train_route_id, operator_id, depart_time)
);
CREATE INDEX IF NOT EXISTS idx_train_schedules_route ON train_schedules(train_route_id);
CREATE INDEX IF NOT EXISTS idx_train_schedules_operator ON train_schedules(operator_id);
CREATE INDEX IF NOT EXISTS idx_train_schedules_train ON train_schedules(train_id);
CREATE INDEX IF NOT EXISTS idx_train_schedules_status ON train_schedules(status);

INSERT INTO system_settings (key, value, updated_at)
VALUES ('payment_whatsapp_number', '', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
ON CONFLICT (key) DO NOTHING;
`;

const BOOKING_ACCESS_TOKEN_MIGRATION = `
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS access_token_hash TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_by TEXT;
`;

const TRAIN_BOOKINGS_MIGRATION = `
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
`;

const SCHEDULE_SEAT_BLOCKS_MIGRATION = `
CREATE TABLE IF NOT EXISTS schedule_seat_blocks (
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  seat_number INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (schedule_id, seat_number)
);
DELETE FROM bookings WHERE notes = '__admin_seat_block__';
`;

export const MIGRATIONS: Migration[] = [
  {
    id: "0001_initial_schema",
    description: "Create all BuuPass tables and indexes (SQLite schema v11 equivalent).",
    sql: INITIAL_SCHEMA,
  },
  {
    id: "0002_booking_access_token_and_confirmed_by",
    description: "Add guest booking access token hash and confirming administrator columns.",
    sql: BOOKING_ACCESS_TOKEN_MIGRATION,
  },
  {
    id: "0003_train_bookings",
    description: "Allow train bookings and store their seats.",
    sql: TRAIN_BOOKINGS_MIGRATION,
  },
  {
    id: "0004_schedule_seat_blocks",
    description: "Admin-blocked seats per bus schedule (apply to every day).",
    sql: SCHEDULE_SEAT_BLOCKS_MIGRATION,
  },
];
