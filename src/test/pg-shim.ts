/**
 * Test-only stand-in for the `pg` package, backed by an in-memory PGlite (real Postgres compiled to WASM).
 * vitest aliases `pg` to this file, so the production code in `src/server/db.ts` runs unchanged
 * against a real Postgres engine without needing a network or a Neon database.
 */
import { PGlite } from "@electric-sql/pglite";

type Row = Record<string, unknown>;
type Result = { rows: Row[]; rowCount: number | null };

let instance: PGlite | null = null;

function database(): PGlite {
  if (!instance) {
    instance = new PGlite({
      parsers: {
        20: (value: string) => Number(value), // int8
        1700: (value: string) => Number(value), // numeric
      },
    });
  }
  return instance;
}

/** Drops everything so each test file starts from an empty database. */
export async function resetTestDatabase(): Promise<void> {
  const db = database();
  await db.exec("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
}

// PGlite is a single connection: serialise access so concurrent "clients" queue up like they would
// on a real pool, and a transaction on one client blocks others until it finishes.
let tail: Promise<void> = Promise.resolve();
function acquire(): Promise<() => void> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => (release = resolve));
  const ready = tail.then(() => release);
  tail = tail.then(() => next);
  return ready;
}

async function execute(text: string, values?: unknown[]): Promise<Result> {
  const db = database();
  if (!values || values.length === 0) {
    const results = await db.exec(text);
    const last = results[results.length - 1];
    const rows = (last?.rows as Row[]) ?? [];
    return { rows, rowCount: rows.length > 0 ? rows.length : (last?.affectedRows ?? 0) };
  }
  const result = await db.query<Row>(text, values as unknown[]);
  return {
    rows: result.rows,
    rowCount: result.rows.length > 0 ? result.rows.length : (result.affectedRows ?? 0),
  };
}

class Client {
  private releaseLock: (() => void) | null = null;
  async lock() {
    this.releaseLock = await acquire();
  }
  query(text: string, values?: unknown[]) {
    return execute(text, values);
  }
  release() {
    this.releaseLock?.();
    this.releaseLock = null;
  }
}

export class Pool {
  constructor(_options?: unknown) {}
  on() {
    return this;
  }
  async query(text: string, values?: unknown[]) {
    const release = await acquire();
    try {
      return await execute(text, values);
    } finally {
      release();
    }
  }
  async connect() {
    const client = new Client();
    await client.lock();
    return client;
  }
  async end() {}
}

export const types = { setTypeParser() {} };

export default { Pool, types };
