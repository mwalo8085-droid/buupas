import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", ".next", "out", "dist", "docs/research/extract"],
    globals: true,
  },
  resolve: {
    alias: [
      { find: /^@\/(.+)$/, replacement: path.resolve(__dirname, "src", "$1") },
      { find: "node:sqlite", replacement: path.resolve(__dirname, "vitest/mocks/sqlite.ts") },
    ],
    conditions: ["node"],
  },
});
