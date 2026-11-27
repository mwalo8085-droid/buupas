import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

const SCHEMA_VERSION = 1;

const SCHEMA = `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE otp_challenges (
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
CREATE INDEX idx_otp_identifier_created ON otp_challenges(identifier, created_at);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  county TEXT,
  country TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE operators (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE routes (
  id TEXT PRIMARY KEY,
  origin_city_id TEXT NOT NULL REFERENCES cities(id),
  destination_city_id TEXT NOT NULL REFERENCES cities(id),
  distance_km INTEGER,
  duration_min INTEGER NOT NULL,
  base_price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  UNIQUE (origin_city_id, destination_city_id)
);

CREATE TABLE schedules (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes(id),
  operator_id TEXT NOT NULL REFERENCES operators(id),
  depart_time TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  bus_class TEXT NOT NULL,
  total_seats INTEGER NOT NULL,
  amenities TEXT NOT NULL DEFAULT '[]',
  UNIQUE (route_id, operator_id, depart_time)
);
CREATE INDEX idx_schedules_route ON schedules(route_id);

CREATE TABLE hotels (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city_id TEXT NOT NULL REFERENCES cities(id),
  address TEXT NOT NULL,
  description TEXT NOT NULL,
  star_rating INTEGER NOT NULL,
  guest_rating REAL NOT NULL,
  review_count INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL,
  amenities TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX idx_hotels_city ON hotels(city_id);

CREATE TABLE room_types (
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
CREATE INDEX idx_room_types_hotel ON room_types(hotel_id);

CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id),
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
CREATE INDEX idx_bookings_user ON bookings(user_id, created_at DESC);
CREATE INDEX idx_bookings_status_expiry ON bookings(status, expires_at);

CREATE TABLE booking_seats (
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
CREATE INDEX idx_booking_seats_booking ON booking_seats(booking_id);

CREATE TABLE booking_rooms (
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
CREATE INDEX idx_booking_rooms_lookup ON booking_rooms(room_type_id, check_in, check_out);
CREATE INDEX idx_booking_rooms_booking ON booking_rooms(booking_id);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('mpesa', 'airtel', 'card')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  phone TEXT,
  provider_ref TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX idx_payments_booking ON payments(booking_id, created_at DESC);
CREATE INDEX idx_payments_status ON payments(status);
`;

const globalForDb = globalThis as unknown as { __buupassDb?: DatabaseSync };

function migrate(db: DatabaseSync): void {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number } | undefined;
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(SCHEMA);
    seedDatabase(db);
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function openDatabase(): DatabaseSync {
  const path = process.env.BUUPASS_DB_PATH ?? resolve(process.cwd(), "data", "buupass.db");
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }

  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  migrate(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__buupassDb) {
    globalForDb.__buupassDb = openDatabase();
  }
  return globalForDb.__buupassDb;
}

export type SqlValue = string | number | null;

export function all<T>(sql: string, ...params: SqlValue[]): T[] {
  return getDb().prepare(sql).all(...params) as T[];
}

export function one<T>(sql: string, ...params: SqlValue[]): T | undefined {
  return getDb().prepare(sql).get(...params) as T | undefined;
}

export function run(sql: string, ...params: SqlValue[]): { changes: number; lastInsertRowid: number } {
  const result = getDb().prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction may already be rolled back by SQLite.
    }
    throw error;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function isoFromNow(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
