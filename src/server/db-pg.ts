/**
 * PostgreSQL database layer for Next.js (Neon).
 *
 * Replaces the SQLite `src/server/db.ts` module for the consolidated
 * Next.js + Neon architecture. Exposes the same `all`, `one`, `run`,
 * and `transaction` API used by the service layer, but backed by the
 * `pg` Pool with `$1`, `$2`, ... parameterized queries.
 *
 * SQLite `?` placeholders are automatically converted to `$1`, `$2`, ...
 * so existing service-layer SQL queries can be reused with minimal changes.
 *
 * Required environment variable:
 *   DATABASE_URL   Neon PostgreSQL connection string
 *
 * The pool is lazily initialized on first use so Next.js can build
 * without a live database connection. Runtime requests will fail
 * safely and clearly if DATABASE_URL is unavailable.
 */

import { Pool, type PoolClient } from "pg";

let poolInstance: Pool | null = null;

function ensurePool(): Pool {
  if (!poolInstance) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is required");
    }
    poolInstance = new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 10_000,
      ...(process.env.DATABASE_SSL === "true"
        ? { ssl: { rejectUnauthorized: false } }
        : {}),
    });
    poolInstance.on("connect", () => {
      console.log("Connected to PostgreSQL database (Next.js)");
    });
    poolInstance.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client", err);
    });
  }
  return poolInstance;
}

export type SqlValue = string | number | null | boolean;

/**
 * Convert SQLite-style `?` placeholders to PostgreSQL `$1`, `$2`, ...
 * Only replaces `?` that are not inside string literals.
 */
export function sqliteToPostgres(sql: string): string {
  let result = "";
  let paramIndex = 1;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      result += ch;
      i++;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] !== "'") {
          result += sql[i];
          i++;
          break;
        }
        if (sql[i] === "'" && sql[i + 1] === "'") {
          result += "''";
          i += 2;
        } else {
          result += sql[i];
          i++;
        }
      }
      continue;
    }
    if (ch === "?") {
      result += `$${paramIndex++}`;
    } else {
      result += ch;
    }
  }
  return result;
}

export async function query<T = any>(
  text: string,
  ...params: SqlValue[]
): Promise<T[]> {
  const pgSql = sqliteToPostgres(text);
  const result = await ensurePool().query(pgSql, params);
  return result.rows as unknown as T[];
}

export async function all<T = any>(
  text: string,
  ...params: SqlValue[]
): Promise<T[]> {
  return query(text, ...params);
}

export async function one<T = any>(
  text: string,
  ...params: SqlValue[]
): Promise<T | undefined> {
  const rows = await query<T>(text, ...params);
  return rows[0];
}

export async function getClient(): Promise<PoolClient> {
  return ensurePool().connect();
}

export async function run(
  text: string,
  ...params: SqlValue[]
): Promise<{ changes: number; lastInsertRowid: number }> {
  const pgSql = sqliteToPostgres(text);
  const result = await ensurePool().query(pgSql, params);
  return { changes: result.rowCount ?? 0, lastInsertRowid: 0 };
}

export async function transaction<T>(
  fn: (client: PoolClient) => T | Promise<T>,
): Promise<T> {
  const client = await ensurePool().connect();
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
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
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
