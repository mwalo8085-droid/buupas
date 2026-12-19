/**
 * Database CLI for Neon/Postgres.
 *
 *   npm run db:migrate   apply pending schema migrations
 *   npm run db:seed      (re)load reference data; safe to repeat, never overwrites rows
 *   npm run db:setup     migrate + seed once (used by the Vercel build)
 *   npm run db:status    show applied migrations
 *
 * Connection: DATABASE_URL_UNPOOLED (preferred, direct connection) or DATABASE_URL.
 * Locally the variables are read from .env.local / .env (e.g. created by `vercel env pull`).
 */
import { createPool } from "../src/server/db";
import { runMigrations } from "../src/server/migrate";

function loadEnvFiles(): void {
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(file);
    } catch {
      // File is optional.
    }
  }
}

async function main(): Promise<void> {
  loadEnvFiles();
  const command = process.argv[2] ?? "setup";
  const log = (message: string) => console.log(`[db] ${message}`);

  if (!["migrate", "seed", "setup", "status"].includes(command)) {
    console.error(`Unknown command "${command}". Use: migrate | seed | setup | status`);
    process.exit(1);
  }

  const pool = createPool("unpooled");
  try {
    if (command === "status") {
      const rows = await pool
        .query("SELECT id, applied_at FROM schema_migrations ORDER BY id")
        .catch(() => null);
      if (!rows || rows.rowCount === 0) log("No migrations applied yet. Run `npm run db:migrate`.");
      else for (const row of rows.rows) log(`${row.id}  (${row.applied_at})`);
      return;
    }

    const seed = command === "migrate" ? "never" : command === "seed" ? "force" : "if-empty";
    const report = await runMigrations(pool, { seed, log });
    log(
      `Done. Applied ${report.applied.length} migration(s), ${report.alreadyApplied.length} already up to date` +
        (report.seeded ? ", reference data loaded." : "."),
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`[db] ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
