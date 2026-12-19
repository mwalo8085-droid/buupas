import { pool } from "./db";

const SCHEMA_STATEMENTS = [
  // Users
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    password_hash TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);`,
  `CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);`,

  // OTP challenges
  `CREATE TABLE IF NOT EXISTS otp_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    identifier TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_otp_identifier_created ON otp_challenges(identifier, created_at);`,

  // Sessions
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_used_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);`,

  // Cities
  `CREATE TABLE IF NOT EXISTS cities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    county TEXT,
    country TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,

  // Operators
  `CREATE TABLE IF NOT EXISTS operators (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    rating REAL NOT NULL DEFAULT 0,
    email TEXT,
    phone TEXT,
    address TEXT,
    contact_person TEXT,
    registration_number TEXT,
    logo_url TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_operators_slug ON operators(slug);`,

  // Routes
  `CREATE TABLE IF NOT EXISTS routes (
    id TEXT PRIMARY KEY,
    origin_city_id TEXT NOT NULL REFERENCES cities(id),
    destination_city_id TEXT NOT NULL REFERENCES cities(id),
    distance_km INTEGER,
    duration_min INTEGER NOT NULL,
    base_price_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'KES',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (origin_city_id, destination_city_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_routes_origin_city ON routes(origin_city_id);`,

  // Buses (must be before bookings)
  `CREATE TABLE IF NOT EXISTS buses (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_buses_operator ON buses(operator_id);`,
  `CREATE INDEX IF NOT EXISTS idx_buses_status ON buses(status);`,
  `CREATE INDEX IF NOT EXISTS idx_buses_registration ON buses(registration_number);`,

  // Schedules
  `CREATE TABLE IF NOT EXISTS schedules (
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
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_schedules_route ON schedules(route_id);`,
  `CREATE INDEX IF NOT EXISTS idx_schedules_status ON schedules(status);`,

  // Hotels
  `CREATE TABLE IF NOT EXISTS hotels (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_hotels_city ON hotels(city_id);`,

  // Room types
  `CREATE TABLE IF NOT EXISTS room_types (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_room_types_hotel ON room_types(hotel_id);`,

  // Bookings
  `CREATE TABLE IF NOT EXISTS bookings (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_status_expiry ON bookings(status, expires_at);`,

  // Booking seats
  `CREATE TABLE IF NOT EXISTS booking_seats (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    schedule_id TEXT NOT NULL REFERENCES schedules(id),
    travel_date TEXT NOT NULL,
    seat_number INTEGER NOT NULL,
    passenger_name TEXT NOT NULL,
    passenger_phone TEXT,
    price_cents INTEGER NOT NULL,
    UNIQUE (schedule_id, travel_date, seat_number)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_booking_seats_booking ON booking_seats(booking_id);`,

  // Booking rooms
  `CREATE TABLE IF NOT EXISTS booking_rooms (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_booking_rooms_lookup ON booking_rooms(room_type_id, check_in, check_out);`,
  `CREATE INDEX IF NOT EXISTS idx_booking_rooms_booking ON booking_rooms(booking_id);`,

  // Payments
  `CREATE TABLE IF NOT EXISTS payments (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);`,

  // Trains
  `CREATE TABLE IF NOT EXISTS trains (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_trains_operator ON trains(operator_id);`,
  `CREATE INDEX IF NOT EXISTS idx_trains_status ON trains(status);`,

  // Train stations
  `CREATE TABLE IF NOT EXISTS train_stations (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_train_stations_code ON train_stations(code);`,
  `CREATE INDEX IF NOT EXISTS idx_train_stations_status ON train_stations(status);`,

  // Train routes
  `CREATE TABLE IF NOT EXISTS train_routes (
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_train_routes_origin ON train_routes(origin_station_id);`,
  `CREATE INDEX IF NOT EXISTS idx_train_routes_destination ON train_routes(destination_station_id);`,
  `CREATE INDEX IF NOT EXISTS idx_train_routes_status ON train_routes(status);`,

  // Train schedules
  `CREATE TABLE IF NOT EXISTS train_schedules (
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
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_train_schedules_route ON train_schedules(train_route_id);`,
  `CREATE INDEX IF NOT EXISTS idx_train_schedules_operator ON train_schedules(operator_id);`,
  `CREATE INDEX IF NOT EXISTS idx_train_schedules_train ON train_schedules(train_id);`,
  `CREATE INDEX IF NOT EXISTS idx_train_schedules_status ON train_schedules(status);`,

  // System settings
  `CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,

  // Migration tracking (versioned, repeatable schema migrations)
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`,
];

// ---------------------------------------------------------------------------
// Versioned, repeatable schema migrations.
//
// Each migration is idempotent (safe to re-run) and is applied at most once,
// tracked by version in the schema_migrations table. Existing PostgreSQL
// records are preserved; only additive, backward-compatible changes are made.
// ---------------------------------------------------------------------------

const SCHEMA_VERSION = 8;

const MIGRATIONS: Array<{ version: number; up: string[] }> = [
  {
    version: 1,
    up: SCHEMA_STATEMENTS.map((stmt) => stmt),
  },
  {
    version: 2,
    up: [
      // cities.status was missing from the base schema; add it with a default.
      `ALTER TABLE cities ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive'))`,
      `CREATE INDEX IF NOT EXISTS idx_cities_status ON cities(status)`,
    ],
  },
  {
    version: 3,
    up: [
      // schedules composite unique constraint on (route_id, operator_id, depart_time).
      `ALTER TABLE schedules ADD CONSTRAINT schedules_route_operator_depart_time_uniq UNIQUE (route_id, operator_id, depart_time)`,
    ],
  },
  {
    version: 4,
    up: [
      // train_schedules composite unique constraint on (train_route_id, operator_id, depart_time).
      `ALTER TABLE train_schedules ADD CONSTRAINT train_schedules_train_route_operator_depart_time_uniq UNIQUE (train_route_id, operator_id, depart_time)`,
    ],
  },
  {
    version: 5,
    up: [
      // booking access token hash for secure guest booking access.
      `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS access_token_hash TEXT`,
    ],
  },
  {
    version: 6,
    up: [
      // Idempotency keys for booking creation requests.
      `CREATE TABLE IF NOT EXISTS idempotency_keys (
        key TEXT PRIMARY KEY,
        payload_hash TEXT NOT NULL,
        booking_reference TEXT,
        response_body TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_idempotency_keys_booking_reference ON idempotency_keys(booking_reference)`,
    ],
  },
  {
    version: 7,
    up: [
      // Record which administrator confirmed a booking payment.
      `ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_by TEXT REFERENCES users(id)`,
      `CREATE INDEX IF NOT EXISTS idx_bookings_confirmed_by ON bookings(confirmed_by)`,
    ],
  },
  {
    version: 8,
    up: [
      // Index to speed up expiry queries (pending bookings past their expiry).
      `CREATE INDEX IF NOT EXISTS idx_bookings_expire_pending ON bookings(status, expires_at) WHERE status = 'pending'`,
      // Advisory lock tracking table to prevent duplicate expiry processing across instances.
      `CREATE TABLE IF NOT EXISTS expiry_locks (
        id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        locked_at TEXT NOT NULL,
        locked_by TEXT NOT NULL
      )`,
    ],
  },
];

export async function runMigrations(): Promise<void> {
  const client = await pool.connect();
  let applied = 0;
  try {
    await client.query("BEGIN");

    // Ensure the migrations tracking table exists before anything else.
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      )`,
    );

    // Determine which migrations have already been applied.
    const appliedResult = await client.query(
      "SELECT version FROM schema_migrations ORDER BY version",
    );
    const appliedVersions = new Set(appliedResult.rows.map((row) => Number(row.version)));

    const now = new Date().toISOString();

    for (const migration of MIGRATIONS) {
      if (appliedVersions.has(migration.version)) continue;

      // Apply every statement in the migration. Each statement is idempotent
      // (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / constraint re-add is
      // guarded by the version check, so a migration runs at most once).
      for (const stmt of migration.up) {
        await client.query(stmt);
      }

      await client.query(
        "INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING",
        [migration.version, now],
      );
      applied += 1;
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  if (applied > 0) {
    console.log(`Database schema migrated to version ${SCHEMA_VERSION} (${applied} migration(s) applied)`);
  } else {
    console.log(`Database schema already at version ${SCHEMA_VERSION}`);
  }
  await seedDatabase();
}

// Starter seed data: replace with your real list of cities
const cities: [string, string, string, string, string][] = [
  ["nairobi", "Nairobi", "Nairobi", "Kenya", "active"],
  ["mombasa", "Mombasa", "Mombasa", "Kenya", "active"],
  ["kisumu", "Kisumu", "Kisumu", "Kenya", "active"],
  ["nakuru", "Nakuru", "Nakuru", "Kenya", "active"],
  ["eldoret", "Eldoret", "Uasin Gishu", "Kenya", "active"],
  ["nyeri", "Nyeri", "Nyeri", "Kenya", "active"],
  ["malindi", "Malindi", "Kilifi", "Kenya", "active"],
  ["voi", "Voi", "Taita-Taveta", "Kenya", "active"],
];

// Default operators
const operators: [string, string, number][] = [
  ["modern-coast", "Modern Coast", 4.6],
  ["easy-coach", "Easy Coach", 4.4],
  ["mash", "Mash East Africa", 4.5],
];

export async function seedDatabase(): Promise<void> {
  const now = new Date().toISOString();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const [id, name, county, country, status] of cities) {
      await client.query(
        `INSERT INTO cities (id, name, county, country, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [id, name, county, country, status, now]
      );
    }

    for (const [id, name, rating] of operators) {
      await client.query(
        `INSERT INTO operators (id, slug, name, rating, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5)
         ON CONFLICT DO NOTHING`,
        [id, id, name, rating, now]
      );
    }

    await client.query("COMMIT");
    console.log("Database seeded");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}