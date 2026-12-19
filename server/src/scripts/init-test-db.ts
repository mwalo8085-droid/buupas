
const testUrl = process.env.TEST_DATABASE_URL;

if (!testUrl) {
  throw new Error("TEST_DATABASE_URL is required.");
}

const parsed = new URL(testUrl);

if (
  parsed.hostname !== "127.0.0.1" ||
  parsed.port !== "5433" ||
  parsed.pathname !== "/buupass_test" ||
  parsed.username !== "buupass_test"
) {
  throw new Error(
    "SAFETY STOP: Refusing to migrate an unapproved database."
  );
}

// Explicitly override any production DATABASE_URL loaded from .env.
process.env.DATABASE_URL = testUrl;
process.env.DATABASE_SSL = "false";

async function main() {
  const { runMigrations } = await import("../schema");
  const { closePool } = await import("../db");

  try {
    await runMigrations();
    console.log("Test database initialization successful.");
  } finally {
    await closePool();
  }
}

main().catch((error) => {
  console.error("Test database initialization failed:", error);
  process.exitCode = 1;
});
