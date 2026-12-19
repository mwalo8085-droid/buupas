import type { Pool, PoolClient } from "pg";
import { MIGRATIONS } from "./schema";
import { seedDatabase } from "./seed";

/** Arbitrary constant used for the Postgres advisory lock that serialises migrations. */
const MIGRATION_LOCK_ID = 727_274_001;
const SEED_MARKER_ID = "seed:reference-data-v1";

export type MigrationReport = {
  applied: string[];
  alreadyApplied: string[];
  seeded: boolean;
};

async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL DEFAULT '',
      applied_at TEXT NOT NULL
    )
  `);
}

/**
 * Applies every pending migration in order, each inside its own transaction.
 * A Postgres advisory lock makes concurrent runs (e.g. two simultaneous Vercel builds) safe.
 *
 * Pass a pool created from the *unpooled* Neon connection string; advisory locks and DDL
 * do not work reliably through pgbouncer in transaction mode.
 */
export async function runMigrations(
  pool: Pool,
  options: { seed?: "if-empty" | "force" | "never"; log?: (message: string) => void } = {},
): Promise<MigrationReport> {
  const log = options.log ?? (() => {});
  const seedMode = options.seed ?? "never";
  const client = await pool.connect();
  const report: MigrationReport = { applied: [], alreadyApplied: [], seeded: false };

  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
    await ensureMigrationsTable(client);

    const appliedRows = await client.query<{ id: string }>("SELECT id FROM schema_migrations");
    const applied = new Set(appliedRows.rows.map((row) => row.id));

    for (const migration of MIGRATIONS) {
      if (applied.has(migration.id)) {
        report.alreadyApplied.push(migration.id);
        continue;
      }
      log(`Applying migration ${migration.id}: ${migration.description}`);
      try {
        await client.query("BEGIN");
        await client.query(migration.sql);
        await client.query(
          "INSERT INTO schema_migrations (id, description, applied_at) VALUES ($1, $2, $3)",
          [migration.id, migration.description, new Date().toISOString()],
        );
        await client.query("COMMIT");
        report.applied.push(migration.id);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw new Error(
          `Migration ${migration.id} failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    if (seedMode !== "never") {
      const marker = await client.query("SELECT 1 FROM schema_migrations WHERE id = $1", [
        SEED_MARKER_ID,
      ]);
      const alreadySeeded = (marker.rowCount ?? 0) > 0;
      if (seedMode === "force" || !alreadySeeded) {
        log(
          "Loading reference data (cities, operators, routes, schedules, hotels, buses, trains)...",
        );
        try {
          await client.query("BEGIN");
          await seedDatabase(client);
          await client.query(
            `INSERT INTO schema_migrations (id, description, applied_at) VALUES ($1, $2, $3)
             ON CONFLICT (id) DO NOTHING`,
            [SEED_MARKER_ID, "Initial reference data loaded", new Date().toISOString()],
          );
          await client.query("COMMIT");
          report.seeded = true;
        } catch (error) {
          await client.query("ROLLBACK").catch(() => {});
          throw new Error(
            `Seeding failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      } else {
        log("Reference data already loaded; skipping seed.");
      }
    }

    return report;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]).catch(() => {});
    client.release();
  }
}
