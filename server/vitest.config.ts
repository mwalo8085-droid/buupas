import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    globals: true,
  },
  resolve: {
    alias: [
      { find: /^@\/(.+)$/, replacement: path.resolve(__dirname, "src", "$1") },
    ],
    conditions: ["node"],
  },
});
