import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", ".next", "out", "dist", "docs/research/extract", "server"],
    globals: true,
    // PGlite starts a WASM Postgres; give the first query room to boot.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  resolve: {
    alias: [
      { find: /^@\/(.+)$/, replacement: path.resolve(__dirname, "src", "$1") },
      // Run the real `src/server/db.ts` against in-memory Postgres in tests.
      { find: /^pg$/, replacement: path.resolve(__dirname, "src/test/pg-shim.ts") },
    ],
    conditions: ["node"],
  },
});
