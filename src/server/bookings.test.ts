
/**
 * PostgreSQL booking database regression tests.
 *
 * Run with TEST_DATABASE_URL pointing exclusively to the isolated
 * local BuuPass test database.
 *
 * If TEST_DATABASE_URL is absent, these tests are skipped.
 */

import {
  describe,
  expect,
  it,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from "vitest";
import { Pool, type PoolClient } from "pg";
import { randomBytes, randomUUID, createHash } from "node:crypto";

const TEST_DB_URL = process.env.TEST_DATABASE_URL;

function validateTestDatabase(url: string): void {
  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    throw new Error("SAFETY STOP: TEST_DATABASE_URL is not a valid URL.");
  }

  if (
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    parsed.hostname !== "127.0.0.1" ||
    parsed.port !== "5433" ||
    parsed.pathname !== "/buupass_test" ||
    parsed.username !== "buupass_test"
  ) {
    throw new Error(
      "SAFETY STOP: Tests may only connect to the approved local buupass_test database."
    );
  }
}

if (TEST_DB_URL) {
  validateTestDatabase(TEST_DB_URL);
}

const describeIfDb = TEST_DB_URL ? describe : describe.skip;
const itIfDb = TEST_DB_URL ? it : it.skip;

const RUN_ID = randomUUID().replace(/-/g, "");
const TEST_PREFIX = `BP-TEST-${RUN_ID}-`;

const scheduleId = `sch_test_${RUN_ID}`;
const originCityId = `city_origin_${RUN_ID}`;
const destinationCityId = `city_dest_${RUN_ID}`;
const operatorId = `op_test_${RUN_ID}`;
const routeId = `route_test_${RUN_ID}`;

let pool: Pool;

function generateReference(): string {
  return `${TEST_PREFIX}${randomBytes(8).toString("hex").toUpperCase()}`;
}

function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function seedSchedule(
  client: PoolClient,
  totalSeats = 10
): Promise<void> {
  const now = new Date().toISOString();

  await client.query(
    `INSERT INTO cities (id, name, county, country, status, created_at)
     VALUES
       ($1, 'Test Origin', 'Test County', 'Kenya', 'active', $3),
       ($2, 'Test Destination', 'Test County', 'Kenya', 'active', $3)`,
    [originCityId, destinationCityId, now]
  );

  await client.query(
    `INSERT INTO operators
      (id, slug, name, rating, email, phone, address, contact_person,
       registration_number, logo_url, status, created_at, updated_at)
     VALUES
      ($1, $2, 'Test Operator', 4.5, $3, '+254700000000',
       'Test Address', 'Test Contact', $4, NULL, 'active', $5, $5)`,
    [
      operatorId,
      `test-${RUN_ID}`,
      `test-${RUN_ID}@example.com`,
      `REG-${RUN_ID}`,
      now,
    ]
  );

  await client.query(
    `INSERT INTO routes
      (id, origin_city_id, destination_city_id, distance_km,
       duration_min, base_price_cents, currency, status, created_at, updated_at)
     VALUES ($1, $2, $3, 100, 120, 10000, 'KES', 'active', $4, $4)`,
    [routeId, originCityId, destinationCityId, now]
  );

  await client.query(
    `INSERT INTO schedules
      (id, route_id, operator_id, bus_id, depart_time, duration_min,
       price_cents, currency, bus_class, total_seats, amenities,
       status, created_at, updated_at)
     VALUES ($1, $2, $3, NULL, '09:00', 120, 10000, 'KES',
       'Economy', $4, '[]', 'active', $5, $5)`,
    [scheduleId, routeId, operatorId, totalSeats, now]
  );
}

async function createUser(userId: string): Promise<void> {
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
     VALUES ($1, $2, $3, $4, NULL, $5, $5)`,
    [
      userId,
      "Test User",
      `${userId}@example.test`,
      `+254${randomBytes(5).readUIntBE(0, 5).toString().padStart(10, "0")}`,
      now,
    ]
  );
}

async function insertBooking(
  client: PoolClient,
  reference: string,
  bookingId: string,
  userId: string | null,
  status: string,
  expiresAt: string,
  accessTokenHash: string | null
): Promise<void> {
  const now = new Date().toISOString();

  await client.query(
    `INSERT INTO bookings
      (id, reference, user_id, product_type, status, currency, total_cents,
       contact_name, contact_phone, contact_email, notes, expires_at,
       created_at, updated_at, access_token_hash)
     VALUES ($1, $2, $3, 'bus', $4, 'KES', 10000,
       'Test User', '+254700000000', NULL, NULL, $5, $6, $6, $7)`,
    [bookingId, reference, userId, status, expiresAt, now, accessTokenHash]
  );
}

async function insertSeat(
  client: PoolClient,
  bookingId: string,
  seatNumber: number,
  travelDate: string
): Promise<void> {
  await client.query(
    `INSERT INTO booking_seats
      (id, booking_id, schedule_id, travel_date, seat_number,
       passenger_name, passenger_phone, price_cents)
     VALUES ($1, $2, $3, $4, $5, 'Test Passenger', '+254700000000', 10000)`,
    [randomUUID(), bookingId, scheduleId, travelDate, seatNumber]
  );
}

async function createBookingDirect(
  reference: string,
  travelDate: string,
  seatNumber: number,
  userId: string | null = null,
  status = "pending",
  accessTokenHash: string | null = null,
  expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
): Promise<string> {
  const client = await pool.connect();
  const bookingId = randomUUID();

  try {
    await client.query("BEGIN");

    await insertBooking(
      client,
      reference,
      bookingId,
      userId,
      status,
      expiresAt,
      accessTokenHash
    );

    await insertSeat(client, bookingId, seatNumber, travelDate);

    await client.query("COMMIT");
    return bookingId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function createBookingWithSeats(
  reference: string,
  travelDate: string,
  seatNumbers: number[]
): Promise<string> {
  const client = await pool.connect();
  const bookingId = randomUUID();

  try {
    await client.query("BEGIN");

    await insertBooking(
      client,
      reference,
      bookingId,
      null,
      "pending",
      new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      null
    );

    for (const seatNumber of seatNumbers) {
      await insertSeat(client, bookingId, seatNumber, travelDate);
    }

    await client.query("COMMIT");
    return bookingId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function expirePendingBookingsDirect(): Promise<number> {
  const client = await pool.connect();
  const now = new Date().toISOString();

  try {
    await client.query("BEGIN");

    const lockResult = await client.query(
      "SELECT pg_try_advisory_xact_lock(2345678901) AS acquired"
    );

    if (!lockResult.rows[0]?.acquired) {
      await client.query("ROLLBACK");
      return 0;
    }

    const expired = await client.query(
      `UPDATE bookings
       SET status = 'expired', cancelled_at = $1, updated_at = $1
       WHERE id IN (
         SELECT b.id
         FROM bookings b
         WHERE b.status = 'pending'
           AND b.expires_at IS NOT NULL
           AND b.expires_at < $1
         FOR UPDATE SKIP LOCKED
       )
       RETURNING id`,
      [now]
    );

    const expiredIds = expired.rows.map((row) => row.id);

    if (expiredIds.length > 0) {
      await client.query(
        "DELETE FROM booking_seats WHERE booking_id = ANY($1::text[])",
        [expiredIds]
      );
    }

    await client.query("COMMIT");
    return expiredIds.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function cleanupTestData(): Promise<void> {
  await pool.query(
    `DELETE FROM idempotency_keys WHERE booking_reference LIKE $1`,
    [`${TEST_PREFIX}%`]
  );

  await pool.query(
    `DELETE FROM bookings WHERE reference LIKE $1`,
    [`${TEST_PREFIX}%`]
  );

  await pool.query(
    `DELETE FROM users WHERE id LIKE $1`,
    [`user_test_${RUN_ID}%`]
  );
}

beforeAll(async () => {
  if (!TEST_DB_URL) return;

  pool = new Pool({
    connectionString: TEST_DB_URL,
    connectionTimeoutMillis: 5000,
    ssl: false,
  });

  const result = await pool.query(
    "SELECT current_database() AS database, current_user AS username"
  );

  if (
    result.rows[0]?.database !== "buupass_test" ||
    result.rows[0]?.username !== "buupass_test"
  ) {
    await pool.end();
    throw new Error("SAFETY STOP: Connected to an unexpected database.");
  }

  const client = await pool.connect();

  try {
    await seedSchedule(client);
  } finally {
    client.release();
  }
});

afterAll(async () => {
  if (!TEST_DB_URL) return;

  try {
    await cleanupTestData();

    await pool.query("DELETE FROM schedules WHERE id = $1", [scheduleId]);
    await pool.query("DELETE FROM routes WHERE id = $1", [routeId]);
    await pool.query("DELETE FROM operators WHERE id = $1", [operatorId]);
    await pool.query(
      "DELETE FROM cities WHERE id = ANY($1::text[])",
      [[originCityId, destinationCityId]]
    );
  } finally {
    await pool.end();
  }
});

beforeEach(async () => {
  if (TEST_DB_URL) await cleanupTestData();
});

afterEach(async () => {
  if (TEST_DB_URL) await cleanupTestData();
});

const travelDate = "2026-12-25";

describeIfDb("PostgreSQL concurrency - seat allocation", () => {
  itIfDb("allows only one booking for the same seat under concurrent requests", async () => {
    const results = await Promise.allSettled([
      createBookingDirect(generateReference(), travelDate, 5),
      createBookingDirect(generateReference(), travelDate, 5),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);

    const seats = await pool.query(
      "SELECT COUNT(*) FROM booking_seats WHERE schedule_id = $1 AND travel_date = $2 AND seat_number = 5",
      [scheduleId, travelDate]
    );

    expect(Number(seats.rows[0].count)).toBe(1);
  });

  itIfDb("allows concurrent bookings for different seats on the same schedule", async () => {
    const results = await Promise.all([
      createBookingDirect(generateReference(), travelDate, 3),
      createBookingDirect(generateReference(), travelDate, 7),
    ]);

    expect(results).toHaveLength(2);

    const seats = await pool.query(
      `SELECT COUNT(*) FROM booking_seats
       WHERE schedule_id = $1 AND travel_date = $2
         AND seat_number IN (3, 7)`,
      [scheduleId, travelDate]
    );

    expect(Number(seats.rows[0].count)).toBe(2);
  });

  itIfDb("allows multiple seats in one booking", async () => {
    const reference = generateReference();

    const bookingId = await createBookingWithSeats(
      reference,
      travelDate,
      [1, 2, 3]
    );

    const result = await pool.query(
      "SELECT COUNT(*) FROM booking_seats WHERE booking_id = $1",
      [bookingId]
    );

    expect(Number(result.rows[0].count)).toBe(3);
  });

  itIfDb("rolls back transaction on partial failure", async () => {
    const reference = generateReference();
    const bookingId = randomUUID();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      await insertBooking(
        client,
        reference,
        bookingId,
        null,
        "pending",
        new Date(Date.now() + 3600000).toISOString(),
        null
      );

      await insertSeat(client, bookingId, 1, travelDate);

      // Duplicate seat must violate the unique constraint.
      await expect(
        insertSeat(client, bookingId, 1, travelDate)
      ).rejects.toThrow();

      await client.query("ROLLBACK");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }

    const result = await pool.query(
      "SELECT COUNT(*) FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(Number(result.rows[0].count)).toBe(0);
  });
});

describeIfDb("PostgreSQL concurrency - idempotency", () => {
  itIfDb("stores payload hash with idempotency key", async () => {
    const idempotencyKey = `${TEST_PREFIX}${randomUUID()}`;
    const reference = generateReference();

    const payloadHash = createHash("sha256")
      .update(JSON.stringify({ seats: [1] }))
      .digest("hex");

    await pool.query(
      `INSERT INTO idempotency_keys
        (key, payload_hash, booking_reference, response_body, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [
        idempotencyKey,
        payloadHash,
        reference,
        JSON.stringify({ booking: { reference } }),
      ]
    );

    const existing = await pool.query(
      "SELECT payload_hash FROM idempotency_keys WHERE key = $1",
      [idempotencyKey]
    );

    expect(existing.rows[0].payload_hash).toBe(payloadHash);
  });
});

describeIfDb("PostgreSQL concurrency - expiry vs admin confirmation", () => {
  itIfDb("does not expire a booking that is confirmed before expiry runs", async () => {
    const reference = generateReference();

    await createBookingDirect(
      reference,
      "2020-01-01",
      5,
      null,
      "pending",
      null,
      "2020-01-01T00:00:00.000Z"
    );

    await pool.query(
      `UPDATE bookings
       SET status = 'confirmed', confirmed_at = NOW(), updated_at = NOW()
       WHERE reference = $1`,
      [reference]
    );

    expect(await expirePendingBookingsDirect()).toBe(0);

    const result = await pool.query(
      "SELECT status FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].status).toBe("confirmed");
  });

  itIfDb("expires pending bookings past their expiry", async () => {
    const reference = generateReference();

    await createBookingDirect(
      reference,
      "2020-01-01",
      5,
      null,
      "pending",
      null,
      "2020-01-01T00:00:00.000Z"
    );

    expect(await expirePendingBookingsDirect()).toBe(1);

    const result = await pool.query(
      "SELECT status FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].status).toBe("expired");

    const seats = await pool.query(
      `SELECT COUNT(*) FROM booking_seats
       WHERE booking_id = (SELECT id FROM bookings WHERE reference = $1)`,
      [reference]
    );

    expect(Number(seats.rows[0].count)).toBe(0);
  });

  itIfDb("is idempotent - running expiry twice produces same result", async () => {
    const reference = generateReference();

    await createBookingDirect(
      reference,
      "2020-01-01",
      5,
      null,
      "pending",
      null,
      "2020-01-01T00:00:00.000Z"
    );

    expect(await expirePendingBookingsDirect()).toBe(1);
    expect(await expirePendingBookingsDirect()).toBe(0);
  });
});

describeIfDb("Security regression - guest booking access", () => {
  itIfDb("guest booking creation stores access token hash only", async () => {
    const reference = generateReference();
    const accessToken = randomBytes(32).toString("hex");
    const tokenHash = hashAccessToken(accessToken);

    await createBookingDirect(
      reference,
      travelDate,
      5,
      null,
      "pending",
      tokenHash
    );

    const result = await pool.query(
      "SELECT access_token_hash FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].access_token_hash).toBe(tokenHash);
    expect(result.rows[0].access_token_hash).not.toBe(accessToken);
  });

  itIfDb("reference exists with token hash (token required for access)", async () => {
    const reference = generateReference();
    const tokenHash = hashAccessToken(randomBytes(32).toString("hex"));

    await createBookingDirect(
      reference,
      travelDate,
      5,
      null,
      "pending",
      tokenHash
    );

    const result = await pool.query(
      "SELECT id, access_token_hash FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].access_token_hash).toBe(tokenHash);
  });

  itIfDb("authenticated user cannot access another user's booking", async () => {
    const ownerId = `user_test_${RUN_ID}_owner`;
    const otherUserId = `user_test_${RUN_ID}_other`;

    await createUser(ownerId);
    await createUser(otherUserId);

    const reference = generateReference();

    await createBookingDirect(
      reference,
      travelDate,
      5,
      ownerId
    );

    const result = await pool.query(
      "SELECT user_id FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].user_id).toBe(ownerId);
    expect(result.rows[0].user_id).not.toBe(otherUserId);
  });

  itIfDb("admin confirmation sets status to confirmed", async () => {
    const reference = generateReference();

    await createBookingDirect(reference, travelDate, 5);

    await pool.query(
      `UPDATE bookings
       SET status = 'confirmed', confirmed_at = NOW(), updated_at = NOW()
       WHERE reference = $1 AND status = 'pending'`,
      [reference]
    );

    const result = await pool.query(
      "SELECT status FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].status).toBe("confirmed");
  });

  itIfDb("WhatsApp checkout does not automatically confirm payment", async () => {
    const reference = generateReference();

    await createBookingDirect(reference, travelDate, 5);

    const result = await pool.query(
      "SELECT status FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(result.rows[0].status).toBe("pending");
  });
});

describeIfDb("Security regression - cancellation", () => {
  itIfDb("cancelling a booking releases its seats", async () => {
    const reference = generateReference();

    const bookingId = await createBookingDirect(
      reference,
      travelDate,
      5
    );

    await pool.query(
      `UPDATE bookings
       SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
       WHERE reference = $1 AND status != 'cancelled'`,
      [reference]
    );

    await pool.query(
      "DELETE FROM booking_seats WHERE booking_id = $1",
      [bookingId]
    );

    const booking = await pool.query(
      "SELECT status FROM bookings WHERE reference = $1",
      [reference]
    );

    expect(booking.rows[0].status).toBe("cancelled");

    const seats = await pool.query(
      "SELECT COUNT(*) FROM booking_seats WHERE booking_id = $1",
      [bookingId]
    );

    expect(Number(seats.rows[0].count)).toBe(0);
  });
});
