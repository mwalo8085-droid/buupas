import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

const SCHEMA_VERSION = 11;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NULL,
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

const globalForDb = globalThis as unknown as {
  __buupassDb?: DatabaseSync;
};

export type SqlValue = string | number | null;

export function nowIso(): string {
  return new Date().toISOString();
}

export function isoFromNow(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

function migrate(db: DatabaseSync): void {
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

    // Version 10 -> 11: add password_hash column to users for email/password auth.
    if (currentVersion < 11) {
      try {
        db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT NULL");
      } catch {
        // Column may already exist on a partially migrated database; ignore.
      }
    }

    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function seedBuses(db: DatabaseSync): void {
  const createdAt = new Date().toISOString();
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);

  const operators = db
    .prepare("SELECT id, slug FROM operators")
    .all() as { id: string; slug: string }[];
  if (operators.length === 0) return;

  const bySlug = new Map(operators.map((op) => [op.slug, op.id]));

  const buses: [string, string, string, string, string, number, string[], string][] = [
    ["KCB 123A", "Modern Coach Express", "modern-coast", "Volvo B8R", "luxury", 44, ["wifi", "usb", "ac", "reclining_seats"], "active"],
    ["KCC 456B", "EasyRide Shuttle", "easy-coach", "Isuzu Nissan", "standard", 36, ["wifi", "usb", "ac"], "active"],
    ["KCD 789C", "Mash Premier", "mash", "Scania K360", "vip", 49, ["wifi", "usb", "ac", "refreshments", "reclining_seats"], "active"],
    ["KCE 101D", "Guardian Express", "guardian", "Volvo B7R", "standard", 44, ["wifi", "ac", "luggage"], "maintenance"],
    ["KCF 202E", "Super Metro City", "super-metro", "Isuzu Nissan", "economy", 49, ["usb", "ac"], "active"],
    ["KCG 303F", "Nairobi Express", "nairobi-express", "Scania K360", "luxury", 44, ["wifi", "usb", "ac", "reclining_seats"], "active"],
    ["KCH 404G", "Coastline Safaris", "coastline", "Volvo B8R", "vip", 36, ["wifi", "usb", "ac", "refreshments", "reclining_seats"], "inactive"],
  ];

  for (const [reg, name, operatorSlug, model, busType, capacity, amenities, status] of buses) {
    const operatorId = bySlug.get(operatorSlug);
    if (!operatorId) continue;
    insert(
      `INSERT OR IGNORE INTO buses
         (id, registration_number, name, operator_id, model, bus_type, seat_capacity, amenities, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId(), reg, name, operatorId, model, busType, capacity, JSON.stringify(amenities), status, createdAt, createdAt],
    );
  }
}

function seedOperators(db: DatabaseSync): void {
  const createdAt = new Date().toISOString();
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);

  const operators: [string, string, string, string, string, string, string, string, string, string][] = [
    ["modern-coast", "Modern Coast", "MOD-2021-001", "info@moderncoast.co.ke", "+254700100000", "Moi Avenue, Nairobi", "Jane Njeri", "Nairobi, Mombasa, Kisumu", "https://api.dicebear.com/7.x/avataaars/svg?seed=ModernCoast", "active"],
    ["easy-coach", "Easy Coach", "EC-2020-050", "support@easycoach.co.ke", "+254700200000", "River Road, Nairobi", "John Kamau", "Nairobi, Kisumu, Eldoret, Kakamega", "https://api.dicebear.com/7.x/avataaars/svg?seed=EasyCoach", "active"],
    ["mash", "Mash East Africa", "MASH-2019-120", "ops@masheastafrica.com", "+254700300000", "Kampala Road, Kampala", "Sarah Nakato", "Kampala, Jinja, Nairobi", "https://api.dicebear.com/7.x/avataaars/svg?seed=MashEastAfrica", "active"],
    ["guardian", "Guardian Angel", "GA-2022-005", "contact@guardianangel.co.ke", "+254700400000", "Kenyatta Avenue, Nakuru", "Peter Otieno", "Nakuru, Nairobi, Eldoret", "https://api.dicebear.com/7.x/avataaars/svg?seed=GuardianAngel", "active"],
    ["super-metro", "Super Metro", "SM-2021-180", "hello@supermetro.co.ke", "+254700500000", "Tom Mboya Street, Nairobi", "Grace Wanjiku", "Nairobi, Mombasa, Nakuru", "https://api.dicebear.com/7.x/avataaars/svg?seed=SuperMetro", "active"],
    ["nairobi-express", "Nairobi Express", "NE-2020-030", "info@nairobiexpress.co.ke", "+254700600000", "Accra Road, Nairobi", "David Mwangi", "Nairobi, Thika, Machakos", "https://api.dicebear.com/7.x/avataaars/svg?seed=NairobiExpress", "active"],
    ["coastline", "Coastline Safaris", "CS-2018-090", "bookings@coastlinesafaris.co.ke", "+254700700000", "Nkrumah Road, Mombasa", "Fatuma Hassan", "Mombasa, Diani, Malindi", "https://api.dicebear.com/7.x/avataaars/svg?seed=CoastlineSafaris", "inactive"],
  ];

  for (const [slug, name, regNumber, email, phone, address, contactPerson, operatingLocations, logoUrl, status] of operators) {
    insert(
      `INSERT OR IGNORE INTO operators
         (id, slug, name, rating, email, phone, address, contact_person, registration_number, logo_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId(), slug, name, 4.5, email, phone, address, contactPerson, regNumber, logoUrl, status, createdAt],
    );
  }
}

function seedRouteStatuses(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  // All existing routes default to 'active' status via the DEFAULT constraint.
}

function seedCityStatuses(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  // All existing cities default to 'active' status via the DEFAULT constraint.
}

function seedScheduleStatuses(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  // All existing schedules default to 'active' status via the DEFAULT constraint.
}

function seedTrainStations(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  const now = new Date().toISOString();

  const stations: [string, string, string, string][] = [
    ["NBO", "Nairobi", "Nairobi Terminus", "active"],
    ["MBA", "Mombasa", "Mombasa Terminus", "active"],
    ["SYK", "Syokimau", "Syokimau Railway Station", "active"],
    ["ATH", "Athi River", "Athi River Railway Station", "active"],
    ["MRK", "Mariakani", "Mariakani Railway Station", "active"],
    ["MTA", "Mtito Andei", "Mtito Andei Railway Station", "active"],
    ["VOI", "Voi", "Voi Railway Station", "active"],
    ["EML", "Emali", "Emali Railway Station", "active"],
    ["KBZ", "Kibwezi", "Kibwezi Railway Station", "active"],
  ];

  for (const [code, name, fullName, status] of stations) {
    insert(
      `INSERT OR IGNORE INTO train_stations
         (id, code, name, full_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [newId(), code, name, fullName, status, now, now],
    );
  }
}

function seedTrainRoutes(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  const now = new Date().toISOString();

  const stations = db
    .prepare("SELECT id, code FROM train_stations")
    .all() as { id: string; code: string }[];
  if (stations.length === 0) return;

  const byCode = new Map(stations.map((s) => [s.code, s.id]));

  const routes: [string, string, number, number, number][] = [
    ["NBO", "MBA", 485, 480, 150000],
    ["MBA", "NBO", 485, 480, 150000],
    ["NBO", "SYK", 30, 30, 30000],
    ["SYK", "NBO", 30, 30, 30000],
    ["NBO", "ATH", 60, 60, 50000],
    ["ATH", "NBO", 60, 60, 50000],
    ["NBO", "VOI", 340, 330, 140000],
    ["VOI", "NBO", 340, 330, 140000],
    ["MBA", "VOI", 145, 120, 60000],
    ["VOI", "MBA", 145, 120, 60000],
    ["NBO", "MTA", 240, 240, 100000],
    ["MTA", "NBO", 240, 240, 100000],
    ["NBO", "MRK", 480, 420, 160000],
    ["MRK", "NBO", 480, 420, 160000],
    ["NBO", "EML", 120, 120, 60000],
    ["EML", "NBO", 120, 120, 60000],
    ["NBO", "KBZ", 200, 210, 90000],
    ["KBZ", "NBO", 200, 210, 90000],
  ];

  for (const [originCode, destCode, distanceKm, durationMin, basePriceCents] of routes) {
    const originId = byCode.get(originCode);
    const destId = byCode.get(destCode);
    if (!originId || !destId) continue;
    insert(
      `INSERT OR IGNORE INTO train_routes
         (id, origin_station_id, destination_station_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'KES', 'active', ?, ?)`,
      [newId(), originId, destId, distanceKm, durationMin, basePriceCents, now, now],
    );
  }
}

function seedTrains(db: DatabaseSync): void {
  const insert = (sql: string, params: SqlValue[]) => db.prepare(sql).run(...params);
  const now = new Date().toISOString();

  const operators = db
    .prepare("SELECT id, slug FROM operators")
    .all() as { id: string; slug: string }[];
  if (operators.length === 0) return;

  const bySlug = new Map(operators.map((op) => [op.slug, op.id]));

  const trains: [string, string, string, number, string[], string][] = [
    ["SCR001", "Madaraka Express", "inter-county", 44, ["wifi", "usb", "ac", "reclining_seats"], "active"],
    ["SCR002", "Madaraka Express", "express", 49, ["wifi", "usb", "ac", "refreshments", "reclining_seats"], "active"],
    ["SCR003", "Madaraka Express", "express", 44, ["wifi", "ac", "luggage"], "active"],
    ["SCR004", "Madaraka Express", "leisure", 44, ["wifi", "usb", "ac", "reclining_seats"], "active"],
    ["SCR005", "Madaraka Express", "inter-county", 36, ["wifi", "usb", "ac"], "active"],
  ];

  for (const [trainNumber, name, trainType, capacity, amenities, status] of trains) {
    const operatorId = bySlug.get("modern-coast");
    if (!operatorId) continue;
    insert(
      `INSERT OR IGNORE INTO trains
         (id, train_number, name, operator_id, train_type, seat_capacity, amenities, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId(), trainNumber, name, operatorId, trainType, capacity, JSON.stringify(amenities), status, now, now],
    );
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

export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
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
