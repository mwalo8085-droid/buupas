import { mkdirSync, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool, type PoolClient, type QueryResult } from "pg";
import { seedDatabase } from "./seed";

const SCHEMA_VERSION = 10;

const USE_POSTGRES = !!process.env.DATABASE_URL;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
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

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  county TEXT,
  country TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS operators (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS routes (
  id TEXT PRIMARY KEY,
  origin_city_id TEXT NOT NULL REFERENCES cities(id),
  destination_city_id TEXT NOT NULL REFERENCES cities(id),
  distance_km INTEGER,
  duration_min INTEGER NOT NULL,
  base_price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  UNIQUE (origin_city_id, destination_city_id)
);

CREATE TABLE IF NOT EXISTS schedules (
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
CREATE INDEX IF NOT EXISTS idx_schedules_route ON schedules(route_id);

CREATE TABLE IF NOT EXISTS hotels (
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

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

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
`;

function pgPlaceholder(sql: string): string {
  // Convert ? placeholders to $1, $2, ... for PostgreSQL
  let paramIndex = 1;
  return sql.replace(/\?/g, () => `$${paramIndex++}`);
}

const globalForDb = globalThis as unknown as {
  __buupassDb?: DatabaseSync | Pool;
};

let pgPool: Pool | null = null;

function getPgPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pgPool;
}

async function migrateSqlite(db: DatabaseSync): Promise<void> {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number } | undefined;
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion >= SCHEMA_VERSION) return;

  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(SCHEMA);
    seedDatabase(db);

    if (currentVersion < 2) {
      db.exec(`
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
      `);

      try {
        db.exec("ALTER TABLE schedules ADD COLUMN bus_id TEXT REFERENCES buses(id)");
      } catch {
        // Column may already exist on a partially migrated database; ignore.
      }
      db.exec("CREATE INDEX IF NOT EXISTS idx_schedules_bus ON schedules(bus_id)");

      seedBuses(db);
    }

    if (currentVersion < 3) {
      try {
        db.exec("ALTER TABLE operators ADD COLUMN email TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN phone TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN address TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN contact_person TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN registration_number TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN logo_url TEXT");
      } catch {}
      try {
        db.exec("ALTER TABLE operators ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))");
      } catch {}
      db.exec("CREATE INDEX IF NOT EXISTS idx_operators_status ON operators(status)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_operators_registration ON operators(registration_number)");
      seedOperators(db);
    }

    if (currentVersion < 4) {
      try {
        db.exec("ALTER TABLE routes ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))");
      } catch {}
      try {
        db.exec("ALTER TABLE cities ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))");
      } catch {}
      db.exec("CREATE INDEX IF NOT EXISTS idx_routes_status ON routes(status)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_cities_status ON cities(status)");
      seedRouteStatuses(db);
      seedCityStatuses(db);
    }

    if (currentVersion < 5) {
      try {
        db.exec("ALTER TABLE schedules ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'cancelled'))");
      } catch {}
      try {
        db.exec("ALTER TABLE schedules ADD COLUMN created_at TEXT NOT NULL DEFAULT ''");
      } catch {}
      try {
        db.exec("ALTER TABLE schedules ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
      } catch {}
      try {
        db.exec("UPDATE schedules SET created_at = datetime('now'), updated_at = datetime('now') WHERE created_at = '' OR created_at IS NULL");
      } catch {}
      db.exec("CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status)");
      seedScheduleStatuses(db);
    }

    if (currentVersion < 6) {
      db.exec(`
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
      `);
      seedTrainStations(db);
      seedTrainRoutes(db);
      seedTrains(db);
    }

    if (currentVersion < 7) {
      try {
        db.exec("ALTER TABLE operators ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
      } catch {}
      try {
        db.exec("UPDATE operators SET updated_at = datetime('now') WHERE updated_at = '' OR updated_at IS NULL");
      } catch {}
    }

    if (currentVersion < 8) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS system_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      const now = nowIso();
      db.prepare(
        "INSERT OR IGNORE INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)",
      ).run("payment_whatsapp_number", "", now);
    }

    if (currentVersion < 9) {
      db.exec(`
        CREATE TABLE payments_new (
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
      `);
      db.exec("INSERT INTO payments_new SELECT * FROM payments");
      db.exec("DROP TABLE payments");
      db.exec("ALTER TABLE payments_new RENAME TO payments");
      db.exec("CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id, created_at DESC)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status)");
    }

    if (currentVersion < 10) {
      db.exec("PRAGMA foreign_keys = OFF");
      try {
        db.exec(`
          CREATE TABLE bookings_new (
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
        `);
        db.exec("INSERT INTO bookings_new SELECT * FROM bookings");
        db.exec("DROP TABLE bookings");
        db.exec("ALTER TABLE bookings_new RENAME TO bookings");
        db.exec("CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC)");
        db.exec("CREATE INDEX IF NOT EXISTS idx_bookings_status_expiry ON bookings(status, expires_at)");
      } finally {
        db.exec("PRAGMA foreign_keys = ON");
      }
    }

    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

async function migratePg(client: PoolClient): Promise<void> {
  const row = await client.query("SELECT current_setting('user_version') AS version");
  const currentVersion = row.rows[0] ? Number(row.rows[0].version) : 0;
  if (currentVersion >= SCHEMA_VERSION) return;

  await client.query("BEGIN");
  try {
    await client.query(SCHEMA);
    await seedDatabasePg(client);

    if (currentVersion < 2) {
      await client.query(`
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
      `);
      await client.query("ALTER TABLE schedules ADD COLUMN bus_id TEXT REFERENCES buses(id)");
      await client.query("CREATE INDEX IF NOT EXISTS idx_schedules_bus ON schedules(bus_id)");
      await seedBusesPg(client);
    }

    if (currentVersion < 3) {
      try { await client.query("ALTER TABLE operators ADD COLUMN email TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN phone TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN address TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN contact_person TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN registration_number TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN logo_url TEXT"); } catch {}
      try { await client.query("ALTER TABLE operators ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))"); } catch {}
      await client.query("CREATE INDEX IF NOT EXISTS idx_operators_status ON operators(status)");
      await client.query("CREATE INDEX IF NOT EXISTS idx_operators_registration ON operators(registration_number)");
      await seedOperatorsPg(client);
    }

    if (currentVersion < 4) {
      try { await client.query("ALTER TABLE routes ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))"); } catch {}
      try { await client.query("ALTER TABLE cities ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))"); } catch {}
      await client.query("CREATE INDEX IF NOT EXISTS idx_routes_status ON routes(status)");
      await client.query("CREATE INDEX IF NOT EXISTS idx_cities_status ON cities(status)");
      await seedRouteStatusesPg(client);
      await seedCityStatusesPg(client);
    }

    if (currentVersion < 5) {
      try { await client.query("ALTER TABLE schedules ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'cancelled'))"); } catch {}
      try { await client.query("ALTER TABLE schedules ADD COLUMN created_at TEXT NOT NULL DEFAULT ''"); } catch {}
      try { await client.query("ALTER TABLE schedules ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''"); } catch {}
      try { await client.query("UPDATE schedules SET created_at = NOW(), updated_at = NOW() WHERE created_at = '' OR created_at IS NULL"); } catch {}
      await client.query("CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status)");
      seedScheduleStatusesPg(client);
    }

    if (currentVersion < 6) {
      await client.query(`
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
      `);
      await seedTrainStationsPg(client);
      await seedTrainRoutesPg(client);
      await seedTrainsPg(client);
    }

    if (currentVersion < 7) {
      try { await client.query("ALTER TABLE operators ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''"); } catch {}
      try { await client.query("UPDATE operators SET updated_at = NOW() WHERE updated_at = '' OR updated_at IS NULL"); } catch {}
    }

    if (currentVersion < 8) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS system_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      const now = nowIso();
      await client.query(
        "INSERT INTO system_settings (key, value, updated_at) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING",
        ["payment_whatsapp_number", "", now],
      );
    }

    if (currentVersion < 9) {
      await client.query(`
        CREATE TABLE payments_new (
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
      `);
      await client.query("INSERT INTO payments_new SELECT * FROM payments");
      await client.query("DROP TABLE payments");
      await client.query("ALTER TABLE payments_new RENAME TO payments");
      await client.query("CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id, created_at DESC)");
      await client.query("CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status)");
    }

    if (currentVersion < 10) {
      await client.query(`
        CREATE TABLE bookings_new (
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
      `);
      await client.query("INSERT INTO bookings_new SELECT * FROM bookings");
      await client.query("DROP TABLE bookings");
      await client.query("ALTER TABLE bookings_new RENAME TO bookings");
      await client.query("CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC)");
      await client.query("CREATE INDEX IF NOT EXISTS idx_bookings_status_expiry ON bookings(status, expires_at)");
    }

    await client.query(`UPDATE system_settings SET value = $1 WHERE key = $2`, [String(SCHEMA_VERSION), "user_version"]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

function openDatabase(): DatabaseSync | Pool {
  if (USE_POSTGRES) {
    return getPgPool();
  }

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

export function getDb(): DatabaseSync | Pool {
  if (!globalForDb.__buupassDb) {
    if (USE_POSTGRES) {
      globalForDb.__buupassDb = getPgPool();
      getPgPool().connect().then((client) => {
        return migratePg(client).finally(() => client.release());
      }).catch((error) => {
        console.error("[db] migration failed", error);
      });
    } else {
      globalForDb.__buupassDb = openDatabase();
    }
  }
  return globalForDb.__buupassDb;
}

export type SqlValue = string | number | null;

export async function all<T>(sql: string, ...params: SqlValue[]): Promise<T[]> {
  const pgSql = pgPlaceholder(sql);
  if (USE_POSTGRES) {
    const result: QueryResult<T> = await getPgPool().query(pgSql, params);
    return result.rows;
  }
  return getDb().prepare(sql).all(...params) as T[];
}

export async function one<T>(sql: string, ...params: SqlValue[]): Promise<T | undefined> {
  const pgSql = pgPlaceholder(sql);
  if (USE_POSTGRES) {
    const result: QueryResult<T> = await getPgPool().query(pgSql, params);
    return (result.rows[0] ?? undefined) as T | undefined;
  }
  return getDb().prepare(sql).get(...params) as T | undefined;
}

export async function run(sql: string, ...params: SqlValue[]): Promise<{ changes: number; lastInsertRowid: number }> {
  const pgSql = pgPlaceholder(sql);
  if (USE_POSTGRES) {
    const result: QueryResult = await getPgPool().query(pgSql, params);
    return {
      changes: result.rowCount ?? 0,
      lastInsertRowid: 0,
    };
  }
  const result = getDb().prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export async function transaction<T>(fn: (client: PoolClient | DatabaseSync) => Promise<T>): Promise<T> {
  if (USE_POSTGRES) {
    const client = await getPgPool().connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } else {
    const db = getDb() as DatabaseSync;
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn(db);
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
