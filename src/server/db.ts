import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, types, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

/**
 * PostgreSQL access layer (Neon).
 *
 * - The app reads `DATABASE_URL` (Neon's *pooled* / pgbouncer connection string).
 * - Schema migrations and seeding use `DATABASE_URL_UNPOOLED` (see `migrate.ts`).
 * - SQL is written with `?` placeholders; they are converted to `$1, $2, ...`
 *   by `toPgSql` so that dynamic query builders stay simple.
 * - `transaction()` pins one connection for the whole callback. Every `all/one/run`
 *   call made inside the callback (even in other modules) automatically uses that
 *   connection through AsyncLocalStorage.
 */

// COUNT(*), SUM() and AVG() come back from Postgres as strings (bigint/numeric).
// The app expects plain numbers, exactly as it got from SQLite.
types.setTypeParser(20, (value) => Number(value)); // int8 / bigint
types.setTypeParser(1700, (value) => Number(value)); // numeric

export type SqlValue = string | number | boolean | null;

type Queryable = {
  query: <R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ) => Promise<QueryResult<R>>;
};

const globalForDb = globalThis as unknown as { __buupassPool?: Pool };

export function connectionString(kind: "pooled" | "unpooled" = "pooled"): string {
  const url =
    kind === "unpooled"
      ? (process.env.DATABASE_URL_UNPOOLED ??
        process.env.POSTGRES_URL_NON_POOLING ??
        process.env.DATABASE_URL ??
        process.env.POSTGRES_URL)
      : (process.env.DATABASE_URL ?? process.env.POSTGRES_URL);

  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Neon connection string to the environment " +
        "(Vercel: Project → Settings → Environment Variables, or run `vercel env pull .env.local`).",
    );
  }
  return url;
}

export function createPool(kind: "pooled" | "unpooled" = "pooled"): Pool {
  const pool = new Pool({
    connectionString: connectionString(kind),
    // Serverless functions are short-lived; keep the per-instance pool small and
    // let Neon's pgbouncer do the real pooling.
    max: Number(process.env.DATABASE_POOL_MAX ?? 5) || 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });
  // An idle client erroring (e.g. Neon suspending the compute) must not crash the process.
  pool.on("error", (error) => {
    console.error("[db] idle client error:", error.message);
  });
  return pool;
}

export function getPool(): Pool {
  if (!globalForDb.__buupassPool) {
    globalForDb.__buupassPool = createPool("pooled");
  }
  return globalForDb.__buupassPool;
}

const transactionClient = new AsyncLocalStorage<PoolClient>();

function executor(): Queryable {
  return transactionClient.getStore() ?? getPool();
}

const sqlCache = new Map<string, string>();

/** Converts `?` placeholders to `$1, $2, ...` (ignores `?` inside quoted strings/identifiers). */
export function toPgSql(sql: string): string {
  const cached = sqlCache.get(sql);
  if (cached) return cached;

  let out = "";
  let index = 0;
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    if (quote) {
      out += char;
      if (char === quote) {
        if (sql[i + 1] === quote) {
          out += sql[i + 1];
          i += 1;
        } else {
          quote = null;
        }
      }
    } else if (char === "'" || char === '"') {
      quote = char;
      out += char;
    } else if (char === "?") {
      index += 1;
      out += `$${index}`;
    } else {
      out += char;
    }
  }

  if (sqlCache.size > 500) sqlCache.clear();
  sqlCache.set(sql, out);
  return out;
}

export async function all<T>(sql: string, ...params: SqlValue[]): Promise<T[]> {
  const result = await executor().query(toPgSql(sql), params);
  return result.rows as T[];
}

export async function one<T>(sql: string, ...params: SqlValue[]): Promise<T | undefined> {
  const result = await executor().query(toPgSql(sql), params);
  return result.rows[0] as T | undefined;
}

export async function run(sql: string, ...params: SqlValue[]): Promise<{ changes: number }> {
  const result = await executor().query(toPgSql(sql), params);
  return { changes: result.rowCount ?? 0 };
}

/**
 * Runs `fn` inside a database transaction. Nested calls join the outer transaction.
 * The transaction is rolled back if `fn` throws.
 */
export async function transaction<T>(fn: () => Promise<T>): Promise<T> {
  if (transactionClient.getStore()) return fn();

  const client = await getPool().connect();
  let released = false;
  const release = (error?: Error) => {
    if (released) return;
    released = true;
    client.release(error);
  };

  try {
    await client.query("BEGIN");
    const result = await transactionClient.run(client, fn);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      // The connection is unusable; destroy it instead of returning it to the pool.
      release(rollbackError as Error);
    }
    throw error;
  } finally {
    release();
  }
}

/** True when the error is a Postgres unique-constraint violation (optionally for a specific constraint/table). */
export function isUniqueViolation(error: unknown, match?: string): boolean {
  if (typeof error !== "object" || error === null) return false;
  const pgError = error as { code?: string; constraint?: string; table?: string; message?: string };
  if (pgError.code !== "23505") return false;
  if (!match) return true;
  return Boolean(
    pgError.constraint?.includes(match) ||
    pgError.table?.includes(match) ||
    pgError.message?.includes(match),
  );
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
