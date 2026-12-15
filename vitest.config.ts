import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", ".next", "out", "dist", "docs/research/extract"],
    globals: true,
  },
  server: {
    deps: {
      external: ["sqlite"],
    },
  },
  optimizeDeps: {
    exclude: ["node:sqlite", "sqlite"],
  },
  resolve: {
    conditions: ["node"],
  },
});
