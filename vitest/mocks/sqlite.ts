/**
 * Vitest mock for `node:sqlite`.
 *
 * Vitest/Vite cannot resolve Node's `node:` protocol builtins during module
 * graph construction. This mock provides the minimal `DatabaseSync` /
 * `StatementSync` surface used by `src/server/db.ts` so the module graph can
 * be resolved. The actual database is mocked at the `@/server/db` level in
 * tests, so this mock is never exercised with real data.
 */

export type StatementResultingChanges = {
  changes: number | bigint;
  lastInsertRowid: number | bigint;
};

export class StatementSync {
  all(..._params: unknown[]): unknown[] {
    return [];
  }
  get(..._params: unknown[]): unknown {
    return undefined;
  }
  run(..._params: unknown[]): StatementResultingChanges {
    return { changes: 0, lastInsertRowid: 0 };
  }
  iterate(..._params: unknown[]): IterableIterator<unknown> {
    return (function* () {})();
  }
}

export class DatabaseSync {
  constructor(_path: string) {}
  close(): void {}
  exec(_sql: string): void {}
  prepare(_sql: string): StatementSync {
    return new StatementSync();
  }
}

export { DatabaseSync as default };
