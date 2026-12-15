import { afterEach, beforeEach } from "vitest";

/** Resets the cached database singleton between tests so each test gets a fresh in-memory DB. */
export function resetDb(): void {
  const db = (globalThis as unknown as { __buupassDb?: { close(): void } }).__buupassDb;
  if (db) {
    try {
      db.close();
    } catch {
      // Ignore close errors.
    }
  }
  (globalThis as unknown as { __buupassDb?: unknown }).__buupassDb = undefined;
}

beforeEach(() => {
  process.env.BUUPASS_DB_PATH = ":memory:";
  resetDb();
});

afterEach(() => {
  resetDb();
  delete process.env.BUUPASS_DB_PATH;
});
