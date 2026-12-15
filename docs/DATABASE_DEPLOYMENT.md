# BuuPass — Database Deployment

This document describes the database layer of BuuPass, how it is configured,
and how to deploy it for production.

## 1. Database Engine

BuuPass uses **SQLite** via Node.js's built-in `node:sqlite` module (experimental
feature). The database is a single file on disk.

**Development:** SQLite works well for local development and small-scale deployments.

**Production:** SQLite is file-based and does not support concurrent writes from
multiple instances. For production deployment on serverless platforms (e.g., Vercel),
a managed PostgreSQL database is recommended.

## 2. Schema and Migrations

### Schema Version

The current schema version is **10**. Migrations are defined in
`src/server/db.ts` inside the `migrate()` function.

### Migration System

Migrations run automatically on the first `getDb()` call:

1. `openDatabase()` opens the SQLite file and calls `migrate(db)`.
2. `migrate()` reads `PRAGMA user_version` to determine the current schema version.
3. If the version is less than the target (10), it runs the necessary migration steps.
4. Each migration is wrapped in a transaction (`BEGIN IMMEDIATE` / `COMMIT`) with
   `ROLLBACK` on failure.
5. Seed data is inserted using `INSERT OR IGNORE`, making it idempotent.

### Migration History

| Version | Description |
|---------|-------------|
| 1 | Base schema (users, otp_challenges, sessions, cities, operators, routes, schedules, hotels, room_types, bookings, booking_seats, booking_rooms, payments) |
| 2 | Add `buses` table, link schedules to buses |
| 3 | Enrich operators table (email, phone, address, etc.) |
| 4 | Add status fields to routes and cities |
| 5 | Add status/timestamps to schedules |
| 6 | Add train tables (stations, routes, trains, schedules) |
| 7 | Add `updated_at` to operators |
| 8 | Add `system_settings` key/value store |
| 9 | Recreate `payments` table with expanded provider CHECK constraint (add `whatsapp`) |
| 10 | Make `bookings.user_id` nullable for guest checkout |

## 3. Database Indexes

Indexes are defined for common lookup patterns:

- `idx_otp_identifier_created` — OTP challenges by identifier
- `idx_sessions_user` — Sessions by user
- `idx_schedules_route` — Schedules by route
- `idx_hotels_city` — Hotels by city
- `idx_room_types_hotel` — Room types by hotel
- `idx_bookings_user` — Bookings by user
- `idx_bookings_status_expiry` — Bookings by status and expiry
- `idx_booking_seats_booking` — Booking seats by booking
- `idx_booking_rooms_lookup` — Booking rooms by room type and dates
- `idx_booking_rooms_booking` — Booking rooms by booking
- `idx_payments_booking` — Payments by booking
- `idx_payments_status` — Payments by status
- Plus additional indexes for buses, operators, routes, cities, trains.

## 4. Seed Data

The following data is seeded on first run (using `INSERT OR IGNORE`, so re-seeding is safe):

- **Cities:** 32 cities across Kenya, Uganda, Tanzania, Rwanda, UAE, South Africa
- **Operators:** 7 bus operators (Modern Coast, Easy Coach, Mash, Guardian, Super Metro, Nairobi Express, Coastline)
- **Routes:** 30+ bus routes between cities
- **Schedules:** 3 schedules per route with different operators and times
- **Buses:** 7 buses with registration numbers, models, capacities
- **Train stations:** 10 stations (Nairobi, Mombasa, Syokimau, etc.)
- **Train routes:** 16 train routes
- **Trains:** 6 Madaraka Express trains
- **Hotels:** 11 hotels across multiple cities
- **Room types:** Multiple room types per hotel

## 5. Production Deployment

### Option A: SQLite (Single Instance Only)

For single-instance deployments (e.g., a single VPS):

1. Set `BUUPASS_DB_PATH` to a persistent volume path.
2. Ensure the directory exists and is writable.
3. Set up regular backups of the database file.
4. Enable WAL mode (done automatically by `openDatabase()`).

### Option B: Managed PostgreSQL (Recommended for Production)

For multi-instance or serverless deployments:

1. Provision a managed PostgreSQL instance (e.g., Vercel Postgres, RDS, etc.).
2. Update `src/server/db.ts` to use a PostgreSQL client (e.g., `pg`) instead of `node:sqlite`.
3. Run the schema SQL against PostgreSQL.
4. Seed initial data.
5. Update connection pooling configuration.

**Note:** The current implementation uses SQLite-specific APIs (`DatabaseSync`, `PRAGMA`, etc.). Migrating to PostgreSQL requires changes to `db.ts` and all service files that use SQLite-specific SQL.

## 6. Connection Handling

- Database connection is a singleton on `globalThis` (process-scoped).
- WAL mode is enabled for concurrent read access.
- `busy_timeout` is set to 5000ms.
- Foreign key constraints are enforced (`PRAGMA foreign_keys = ON`).
- The `transaction()` helper provides BEGIN IMMEDIATE/COMMIT/ROLLBACK.

## 7. Backup and Recovery

No automated backup is configured. For production:

1. Schedule regular backups of the database file (`data/buupass.db`).
2. Test restore procedures regularly.
3. Consider point-in-time recovery for critical deployments.

## 8. Database Files

- `src/server/db.ts` — Database connection, schema, migrations, seed data
- `src/server/seed.ts` — Seed data definitions (cities, operators, routes, hotels, etc.)
- `data/buupass.db` — SQLite database file (development, gitignored)
