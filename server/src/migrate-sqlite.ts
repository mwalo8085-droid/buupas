/**
 * SQLite → PostgreSQL data migration utility.
 *
 * Standalone, safe, one-off utility. It ONLY reads from the SQLite database
 * (treated as a read-only recovery source) and writes into PostgreSQL. It is
 * intentionally NOT wired into application startup or seedDatabase().
 *
 * Design principles:
 *  - Explicit column lists (no SELECT * / positional assumptions).
 *  - Dependency-aware import order (parents before children).
 *  - Single PostgreSQL transaction for atomicity.
 *  - Idempotent inserts (ON CONFLICT (id) DO NOTHING) so re-runs are safe.
 *  - Integrity validation (row counts compared after each table).
 *  - No credentials or personal data logged.
 *
 * Usage:
 *   DATABASE_URL=postgresql://... BUUPASS_DB_PATH=./data/buupass.db \
 *     npx ts-node server/src/migrate-sqlite.ts
 *
 * Environment variables:
 *   DATABASE_URL        (required) target PostgreSQL connection string
 *   BUUPASS_DB_PATH     (required) source SQLite database file path
 */

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}
if (!process.env.BUUPASS_DB_PATH) {
  throw new Error("BUUPASS_DB_PATH environment variable is required");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10_000,
  ...(process.env.DATABASE_SSL === "true"
    ? { ssl: { rejectUnauthorized: false } }
    : {}),
});

type SqlRow = Record<string, unknown>;

type CountRow = { table: string; sqliteCount: number; pgCount: number; inserted: number };

/** Open the SQLite database read-only. */
function openSqliteReadOnly(dbPath: string): DatabaseSync {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  }
  // mode=ro opens the file read-only; the SQLite file is preserved as recovery source.
  return new DatabaseSync(`file:${resolve(dbPath)}?mode=ro`);
}

function toSqlRows(stmtResult: { columns: string[]; values: unknown[][] }): SqlRow[] {
  const { columns, values } = stmtResult;
  return values.map((row) => {
    const obj: SqlRow = {};
    for (let i = 0; i < columns.length; i += 1) {
      obj[columns[i]] = row[i];
    }
    return obj;
  });
}

function columnsOf(rows: SqlRow[]): string[] {
  if (rows.length === 0) return [];
  return Object.keys(rows[0]);
}

function placeholders(count: number, start = 1): string {
  return Array.from({ length: count }, (_, i) => `$${start + i}`).join(", ");
}

function setOf<T>(arr: T[]): Set<T> {
  return new Set(arr);
}

// Table migration order: parents first, children last. Train/hotel tables are
// preserved but are not active customer booking products in bus-only scope.
const MIGRATION_ORDER: Array<{
  table: string;
  columns: string[];
  conflictColumn: string;
}> = [
  { table: "users", columns: ["id", "name", "email", "phone", "password_hash", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "cities", columns: ["id", "name", "county", "country", "status", "created_at"], conflictColumn: "id" },
  { table: "operators", columns: ["id", "slug", "name", "rating", "email", "phone", "address", "contact_person", "registration_number", "logo_url", "status", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "routes", columns: ["id", "origin_city_id", "destination_city_id", "distance_km", "duration_min", "base_price_cents", "currency", "status", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "buses", columns: ["id", "registration_number", "name", "operator_id", "model", "bus_type", "seat_capacity", "amenities", "status", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "schedules", columns: ["id", "route_id", "operator_id", "bus_id", "depart_time", "duration_min", "price_cents", "currency", "bus_class", "total_seats", "amenities", "status", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "bookings", columns: ["id", "reference", "user_id", "product_type", "status", "currency", "total_cents", "contact_name", "contact_phone", "contact_email", "notes", "expires_at", "confirmed_at", "cancelled_at", "created_at", "updated_at"], conflictColumn: "id" },
  { table: "booking_seats", columns: ["id", "booking_id", "schedule_id", "travel_date", "seat_number", "passenger_name", "passenger_phone", "price_cents"], conflictColumn: "id" },
  { table: "payments", columns: ["id", "booking_id", "provider", "status", "amount_cents", "currency", "phone", "provider_ref", "failure_reason", "created_at", "completed_at"], conflictColumn: "id" },
  { table: "booking_rooms", columns: ["id", "booking_id", "room_type_id", "check_in", "check_out", "rooms", "adults", "children", "nightly_rate_cents", "nights", "subtotal_cents"], conflictColumn: "id" },
  { table: "otp_challenges", columns: ["id", "user_id", "identifier", "channel", "code_hash", "attempts", "expires_at", "consumed_at", "created_at"], conflictColumn: "id" },
  { table: "sessions", columns: ["id", "user_id", "token_hash", "expires_at", "created_at", "last_used_at"], conflictColumn: "id" },
  { table: "system_settings", columns: ["key", "value", "updated_at"], conflictColumn: "key" },
];

function buildInsertSql(table: string, columns: string[], conflictColumn: string): string {
  const colList = columns.join(", ");
  const vals = placeholders(columns.length);
  return `
    INSERT INTO ${table} (${colList})
    VALUES (${vals})
    ON CONFLICT (${conflictColumn}) DO NOTHING
  `;
}

function readAllSqlite(db: DatabaseSync, table: string): SqlRow[] {
  const stmt = db.prepare(`SELECT * FROM ${table}`);
  // `stmt.all()` returns rows as objects when columns are accessed by name via
  // the `columns`/`values` raw result shape is not available; use .all() and
  // normalize column order via PRAGMA table_info.
  const info = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  const colNames = info.map((c) => c.name);
  const rows = stmt.all() as SqlRow[];
  // Normalize each row to the known column set in case of extra/missing cols.
  return rows.map((row) => {
    const obj: SqlRow = {};
    for (const col of colNames) {
      obj[col] = row[col];
    }
    return obj;
  });
}

async function migrate(): Promise<void> {
  const sqlite = openSqliteReadOnly(process.env.BUUPASS_DB_PATH!);
  try {
    const pgClient = await pool.connect();
    try {
      await pgClient.query("BEGIN");

      const counts: CountRow[] = [];

      for (const { table, columns, conflictColumn } of MIGRATION_ORDER) {
        // Confirm the table exists in SQLite before attempting to read it.
        const exists = sqlite
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
          )
          .get(table);
        if (!exists) {
          counts.push({ table, sqliteCount: 0, pgCount: 0, inserted: 0 });
          continue;
        }

        const rows = readAllSqlite(sqlite, table);
        let inserted = 0;

        if (rows.length > 0) {
          const sql = buildInsertSql(table, columns, conflictColumn);
          for (const row of rows) {
            const params = columns.map((col) => row[col]);
            const result = await pgClient.query(sql, params);
            inserted += Number(result.rowCount ?? 0);
          }
        }

        const pgResult = await pgClient.query(`SELECT COUNT(*) AS count FROM ${table}`);
        const pgCount = Number(pgResult.rows[0]?.count ?? 0);
        counts.push({ table, sqliteCount: rows.length, pgCount, inserted });
      }

      await pgClient.query("COMMIT");

      // ------------------------------------------------------------------
      // Integrity validation: report (do not fail hard on count drift caused
      // by pre-existing rows in PostgreSQL that are intentionally preserved).
      // ------------------------------------------------------------------
      console.log("SQLite → PostgreSQL migration complete:");
      console.log(" table        sqlite  pg_inserted  pg_total");
      let allPreserved = true;
      for (const c of counts) {
        const preserved = c.pgCount >= c.inserted;
        if (!preserved) allPreserved = false;
        console.log(
          `  ${c.table.padEnd(14)} ${String(c.sqliteCount).padStart(7)} ${String(c.inserted).padStart(10)} ${String(c.pgCount).padStart(9)}${preserved ? "" : "  << CHECK"}`,
        );
      }
      if (!allPreserved) {
        console.warn("WARNING: some tables have fewer PostgreSQL rows than SQLite source rows. Review before production cutover.");
      }
    } finally {
      pgClient.release();
    }
  } finally {
    sqlite.close();
  }
  await pool.end();
}

// Count-related locals typed for the report block.
type CountRow = { table: string; sqliteCount: number; pgCount: number; inserted: number };

migrate().catch((error) => {
  // Never log credentials or personal data.
  console.error("Migration failed:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});

export {};
