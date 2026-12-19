import { Router } from "express";
import { pool, nowIso, newId, transaction } from "../db";
import type { PoolClient } from "pg";
import { hashToken } from "../routes/auth";
import { createHash, randomBytes } from "node:crypto";

const router: Router = Router();

const SESSION_TTL_MS = 15 * 60 * 1000; // seats held for 15 minutes
const MAX_SEATS_PER_BOOKING = 6;
const POSTGRES_UNIQUE_VIOLATION = "23505";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Current calendar date in Nairobi (YYYY-MM-DD). */
function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return new Date(parsed.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

function validateTravelDate(value: string): string {
  if (!DATE_RE.test(value)) {
    throw new Error(`"date" must use the YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`"date" must be a valid calendar date.`);
  }
  const today = todayInNairobi();
  if (value < today) {
    throw new Error(`"date" cannot be in the past.`);
  }
  if (value > addDays(today, 365)) {
    throw new Error(`"date" must be within the next 365 days.`);
  }
  return value;
}

/**
 * Resolve an optional session from the request. Returns null when no valid
 * session is present (guest access). Uses hashed token comparison only.
 */
async function getOptionalSession(req: any): Promise<{ user_id: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
  const tokenHash = hashToken(token);
  const result = await pool.query(
    "SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > $2",
    [tokenHash, new Date().toISOString()],
  );
  if (result.rows.length === 0) return null;
  return { user_id: result.rows[0].user_id };
}

async function requireSession(req: any, res: any): Promise<{ user_id: string } | null> {
  const session = await getOptionalSession(req);
  if (!session) {
    res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    return null;
  }
  return session;
}

/** Generate a cryptographically secure booking access token for guest bookings. */
function generateAccessToken(): string {
  return randomBytes(32).toString("hex");
}

/** Hash an access token for storage (plaintext never persisted). */
function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Verify a guest access token against the stored hash using constant-time
 * comparison. Never logs the token.
 */
function verifyAccessToken(provided: string | undefined, stored: string | null): boolean {
  if (!provided || !stored) return false;
  const providedHash = createHash("sha256").update(provided).digest("hex");
  return timingSafeEqual(providedHash, stored);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return createHash("sha256").update(a).digest("hex") ===
    createHash("sha256").update(b).digest("hex");
}

/**
 * Require a valid guest access token when no authenticated session is present.
 * Returns the booking row when access is granted, or sends an error response.
 */
async function requireGuestAccess(
  req: any,
  res: any,
  booking: { user_id: string | null; access_token_hash: string | null },
): Promise<boolean> {
  const session = await getOptionalSession(req);
  // Authenticated users must own the booking.
  if (session) {
    if (booking.user_id === null || booking.user_id !== session.user_id) {
      res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
      return false;
    }
    return true;
  }
  // Guests must present the correct access token.
  const token = req.headers["x-booking-token"] as string | undefined;
  if (!verifyAccessToken(token, booking.access_token_hash)) {
    res.status(401).json({
      error: { code: "unauthorized", message: "Booking access token is required." },
    });
    return false;
  }
  return true;
}

/**
 * Idempotency support for booking creation.
 *
 * Checks whether an idempotency key already exists for this request. If it
 * does and the payload hash matches, returns the stored response body. If it
 * exists with a different payload hash, throws a 409. Otherwise returns null
 * to indicate processing should continue.
 */
async function checkIdempotency(
  client: PoolClient,
  idempotencyKey: string | undefined,
  payloadHash: string,
): Promise<{ bookingReference: string; responseBody: string } | null> {
  if (!idempotencyKey) return null;

  const existing = await client.query(
    "SELECT booking_reference, response_body, payload_hash FROM idempotency_keys WHERE key = $1 FOR UPDATE",
    [idempotencyKey],
  );

  if (existing.rows.length === 0) return null;

  const row = existing.rows[0];
  if (row.payload_hash !== payloadHash) {
    throw new ApiErr(409, "idempotency_conflict", "Idempotency key already used with a different payload.");
  }

  return {
    bookingReference: row.booking_reference ?? "",
    responseBody: row.response_body,
  };
}

/** Store an idempotency key result atomically within the current transaction. */
async function storeIdempotency(
  client: PoolClient,
  idempotencyKey: string | undefined,
  payloadHash: string,
  bookingReference: string,
  responseBody: string,
): Promise<void> {
  if (!idempotencyKey) return;
  await client.query(
    `INSERT INTO idempotency_keys (key, payload_hash, booking_reference, response_body, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (key) DO NOTHING`,
    [idempotencyKey, payloadHash, bookingReference, responseBody, nowIso()],
  );
}

class ApiErr extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiErr";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/bookings - List user's bookings (authenticated only)
// ---------------------------------------------------------------------------

router.get("/", async (req, res) => {
  const session = await requireSession(req, res);
  if (!session) return;

  const { status } = req.query;
  let query = "SELECT * FROM bookings WHERE user_id = $1";
  const params: any[] = [session.user_id];

  if (status) {
    params.push(status);
    query += ` AND status = $${params.length}`;
  }

  query += " ORDER BY created_at DESC LIMIT 100";

  const result = await pool.query(query, params);

  return res.json({
    bookings: result.rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      productType: row.product_type,
      status: row.status,
      currency: row.currency,
      totalCents: row.total_cents,
      contact: {
        name: row.contact_name,
        phone: row.contact_phone,
        email: row.contact_email,
      },
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      expiresAt: row.expires_at,
      confirmedAt: row.confirmed_at,
      cancelledAt: row.cancelled_at,
      payments: [],
    })),
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/bookings/bus - Create a bus booking (guest or authenticated)
// ---------------------------------------------------------------------------

router.post("/bus", async (req, res) => {
  const session = await getOptionalSession(req);
  const userId = session?.user_id ?? null;

  const idempotencyKey = req.headers["idempotency-key"] as string | undefined;
  const { scheduleId, travelDate, seats, contact, notes } = req.body;

  if (!scheduleId || typeof scheduleId !== "string") {
    return res.status(400).json({ error: { code: "invalid_request", message: '"scheduleId" is required.' } });
  }
  if (!travelDate || typeof travelDate !== "string") {
    return res.status(400).json({ error: { code: "invalid_request", message: '"travelDate" is required.' } });
  }
  let validatedDate: string;
  try {
    validatedDate = validateTravelDate(travelDate);
  } catch (error) {
    return res.status(400).json({ error: { code: "invalid_request", message: error instanceof Error ? error.message : "Invalid travel date." } });
  }

  if (!Array.isArray(seats) || seats.length === 0 || seats.length > MAX_SEATS_PER_BOOKING) {
    return res.status(400).json({
      error: { code: "invalid_request", message: `Seats must be between 1 and ${MAX_SEATS_PER_BOOKING}.` },
    });
  }

  if (!contact || !contact.name || !contact.phone) {
    return res.status(400).json({
      error: { code: "invalid_request", message: 'Contact name and phone are required.' },
    });
  }

  const seatNumbers: number[] = [];
  const seenSeats = new Set<number>();
  for (const seat of seats) {
    if (
      !seat ||
      typeof seat.seatNumber !== "number" ||
      !Number.isInteger(seat.seatNumber) ||
      seat.seatNumber < 1 ||
      typeof seat.passengerName !== "string" ||
      seat.passengerName.trim().length < 2
    ) {
      return res.status(400).json({ error: { code: "invalid_request", message: "Each seat needs a valid seatNumber and passengerName." } });
    }
    if (seenSeats.has(seat.seatNumber)) {
      return res.status(400).json({ error: { code: "invalid_request", message: "Duplicate seat number in request." } });
    }
    seenSeats.add(seat.seatNumber);
    seatNumbers.push(seat.seatNumber);
  }

  // Compute payload hash for idempotency binding.
  const payloadHash = createHash("sha256")
    .update(JSON.stringify({ scheduleId, travelDate, seats, contact, notes }))
    .digest("hex");

  try {
    const result = await transaction(async (client: PoolClient) => {
      // Idempotency: return stored result if key already processed with same payload.
      const idempotent = await checkIdempotency(client, idempotencyKey, payloadHash);
      if (idempotent) {
        return { idempotentResult: idempotent, skipCreation: true };
      }

      // Phase 1: Lock the schedule row with FOR UPDATE before checking availability
      // and inserting seats. This prevents concurrent requests from allocating
      // the same seat.
      const scheduleResult = await client.query(
        `SELECT sch.id, sch.route_id, sch.depart_time, sch.duration_min, sch.price_cents,
                sch.currency, sch.bus_class, sch.total_seats, sch.status,
                o.name AS operator_name, o.status AS operator_status,
                rt.origin_city_id, rt.destination_city_id,
                oc.name AS origin_name, dc.name AS destination_name,
                rt.status AS route_status
         FROM schedules sch
         JOIN routes rt ON rt.id = sch.route_id
         JOIN operators o ON o.id = sch.operator_id
         JOIN cities oc ON oc.id = rt.origin_city_id
         JOIN cities dc ON dc.id = rt.destination_city_id
         WHERE sch.id = $1
         FOR UPDATE`,
        [scheduleId],
      );
      if (scheduleResult.rows.length === 0) {
        throw new ApiErr(404, "not_found", "That bus trip does not exist.");
      }
      const schedule = scheduleResult.rows[0];

      if (schedule.status !== "active" || schedule.route_status !== "active" || schedule.operator_status !== "active") {
        throw new ApiErr(409, "trip_ineligible", "That bus trip is not available for booking.");
      }

      // Validate fare server-side: price_cents must be non-negative.
      if (typeof schedule.price_cents !== "number" || schedule.price_cents < 0) {
        throw new ApiErr(409, "invalid_fare", "The schedule fare is invalid.");
      }

      // Seat availability check INSIDE the transaction (pinned client).
      // Only count seats belonging to confirmed bookings or unexpired pending bookings
      // for this travel date — cancelled/expired bookings do not consume inventory.
      const takenResult = await client.query(
        `SELECT bs.seat_number
         FROM booking_seats bs
         JOIN bookings b ON b.id = bs.booking_id
         WHERE bs.schedule_id = $1
           AND bs.travel_date = $2
           AND (
             b.status = 'confirmed'
             OR (b.status = 'pending' AND b.expires_at > NOW())
           )`,
        [scheduleId, validatedDate],
      );
      const takenSeats = new Set(takenResult.rows.map((r: any) => r.seat_number));
      const conflicting = seatNumbers.filter((s) => takenSeats.has(s));
      if (conflicting.length > 0) {
        throw new ApiErr(409, "seat_unavailable", "Some of the selected seats are already booked.", { seats: conflicting });
      }

      // Validate each requested seat is within the bus capacity.
      const totalSeats = Number(schedule.total_seats);
      const outOfRange = seatNumbers.filter((s) => s < 1 || s > totalSeats);
      if (outOfRange.length > 0) {
        throw new ApiErr(400, "invalid_request", `Seat${outOfRange.length > 1 ? "s" : ""} ${outOfRange.join(", ")} exceed bus capacity.`);
      }

      const bookingId = newId();
      const reference = "BP-" + newId().slice(0, 5).toUpperCase();
      const now = nowIso();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
      const totalCents = schedule.price_cents * seats.length;

      // Phase 2: Generate guest access token (plaintext returned once, hash stored).
      const accessToken = generateAccessToken();
      const accessTokenHash = hashAccessToken(accessToken);

      await client.query(
        `INSERT INTO bookings (id, reference, user_id, product_type, status, currency, total_cents,
                 contact_name, contact_phone, contact_email, notes, expires_at, created_at, updated_at, access_token_hash)
         VALUES ($1, $2, $3, 'bus', 'pending', $4, $5, $6, $7, $8, $9, $10, $10, $10, $11)`,
        [bookingId, reference, userId, schedule.currency, totalCents, contact.name, contact.phone, contact.email ?? null, notes ?? null, expiresAt, accessTokenHash],
      );

      for (const seat of seats) {
        await client.query(
          `INSERT INTO booking_seats (id, booking_id, schedule_id, travel_date, seat_number, passenger_name, passenger_phone, price_cents)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [newId(), bookingId, scheduleId, validatedDate, seat.seatNumber, seat.passengerName.trim(), seat.passengerPhone ?? null, schedule.price_cents],
        );
      }

      // Phase 3: Store idempotency key result atomically.
      const responseBody = JSON.stringify({
        booking: {
          id: bookingId,
          reference,
          productType: "bus",
          status: "pending",
          currency: schedule.currency,
          totalCents,
          contact: { name: contact.name, phone: contact.phone, email: contact.email ?? undefined },
          notes: notes ?? undefined,
          createdAt: now,
          updatedAt: now,
          expiresAt,
          confirmedAt: null,
          cancelledAt: null,
          userId,
          accessToken, // plaintext returned only once
          bus: {
            travelDate: validatedDate,
            departureAt: schedule.depart_time,
            arrivalTime: schedule.depart_time,
            operatorName: schedule.operator_name,
            route: { from: schedule.origin_name, to: schedule.destination_name },
            busClass: schedule.bus_class,
            seats: seats.map((s: any) => ({
              seatNumber: s.seatNumber,
              passengerName: s.passengerName,
              passengerPhone: s.passengerPhone,
              priceCents: schedule.price_cents,
            })),
          },
          payments: [],
        },
      });

      await storeIdempotency(client, idempotencyKey, payloadHash, reference, responseBody);

      return {
        bookingId,
        reference,
        schedule,
        totalCents,
        expiresAt,
        now,
        userId,
        accessToken,
        skipCreation: false,
      };
    });

    // Phase 1: Translate PostgreSQL unique violation (23505) into a clean 409.
    // This is a backstop for any race that slips past the FOR UPDATE lock.
    // (The transaction wrapper already rolls back on error.)
    if (result.skipCreation && result.idempotentResult) {
      const stored = JSON.parse(result.idempotentResult.responseBody);
      return res.status(200).json(stored);
    }

    return res.status(201).json(JSON.parse(
      JSON.stringify({
        booking: {
          id: result.bookingId,
          reference: result.reference,
          productType: "bus",
          status: "pending",
          currency: result.schedule.currency,
          totalCents: result.totalCents,
          contact: { name: contact.name, phone: contact.phone, email: contact.email ?? undefined },
          notes: notes ?? undefined,
          createdAt: result.now,
          updatedAt: result.now,
          expiresAt: result.expiresAt,
          confirmedAt: null,
          cancelledAt: null,
          userId: result.userId,
          accessToken: result.accessToken, // plaintext returned only once
          bus: {
            travelDate: validatedDate,
            departureAt: result.schedule.depart_time,
            arrivalTime: result.schedule.depart_time,
            operatorName: result.schedule.operator_name,
            route: { from: result.schedule.origin_name, to: result.schedule.destination_name },
            busClass: result.schedule.bus_class,
            seats: seats.map((s: any) => ({
              seatNumber: s.seatNumber,
              passengerName: s.passengerName,
              passengerPhone: s.passengerPhone,
              priceCents: result.schedule.price_cents,
            })),
          },
          payments: [],
        },
      }),
    ));
  } catch (error) {
    // Phase 1: Translate PostgreSQL unique violation into HTTP 409 seat_unavailable.
    if (error instanceof ApiErr) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } });
    }
    const pgError = error as { code?: string };
    if (pgError?.code === POSTGRES_UNIQUE_VIOLATION) {
      return res.status(409).json({
        error: { code: "seat_unavailable", message: "One or more selected seats are already booked." },
      });
    }
    console.error("Database error creating bus booking:", error);
    return res.status(500).json({ error: { code: "internal_error", message: "Could not create booking." } });
  }
});

// ---------------------------------------------------------------------------
// GET /api/v1/bookings/:reference - Retrieve a booking (guest token or authenticated)
// ---------------------------------------------------------------------------

router.get("/:reference", async (req, res) => {
  const { reference } = req.params;
  if (!reference) {
    return res.status(400).json({ error: { code: "invalid_request", message: "Booking reference is required." } });
  }

  const bookingResult = await pool.query("SELECT * FROM bookings WHERE reference = $1", [reference]);
  if (bookingResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  const booking = bookingResult.rows[0];

  if (!(await requireGuestAccess(req, res, booking))) return;

  return res.json({
    booking: {
      id: booking.id,
      reference: booking.reference,
      productType: booking.product_type,
      status: booking.status,
      currency: booking.currency,
      totalCents: booking.total_cents,
      contact: {
        name: booking.contact_name,
        phone: booking.contact_phone,
        email: booking.contact_email,
      },
      notes: booking.notes,
      createdAt: booking.created_at,
      updatedAt: booking.updated_at,
      expiresAt: booking.expires_at,
      confirmedAt: booking.confirmed_at,
      cancelledAt: booking.cancelled_at,
      payments: [],
    },
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/bookings/:reference/cancel - Cancel a booking (guest token or authenticated)
// ---------------------------------------------------------------------------

router.post("/:reference/cancel", async (req, res) => {
  const { reference } = req.params;
  if (!reference) {
    return res.status(400).json({ error: { code: "invalid_request", message: "Booking reference is required." } });
  }

  try {
    const result = await transaction(async (client: PoolClient) => {
      const bookingResult = await client.query("SELECT * FROM bookings WHERE reference = $1", [reference]);
      if (bookingResult.rows.length === 0) {
        throw new ApiErr(404, "not_found", "Booking not found.");
      }
      const booking = bookingResult.rows[0];

      if (!(await requireGuestAccess({ headers: req.headers } as any, res as any, booking))) {
        // requireGuestAccess already sent the response; signal cancellation.
        return { accessDenied: true };
      }

      if (booking.status === "cancelled") {
        return { booking, alreadyCancelled: true };
      }

      if (booking.status === "expired") {
        throw new ApiErr(409, "booking_expired", "This booking has expired and cannot be cancelled.");
      }

      const now = nowIso();
      await client.query(
        "UPDATE bookings SET status = 'cancelled', cancelled_at = $1, updated_at = $1 WHERE id = $2",
        [now, booking.id],
      );
      // Release held seats.
      await client.query("DELETE FROM booking_seats WHERE booking_id = $1", [booking.id]);
      // Mark pending payments as failed.
      await client.query(
        "UPDATE payments SET status = 'failed', failure_reason = $1, completed_at = $2 WHERE booking_id = $3 AND status = 'pending'",
        ["Booking was cancelled before payment completed.", now, booking.id],
      );

      return { booking, alreadyCancelled: false, now };
    });

    if (result.accessDenied) return;
    if (result.alreadyCancelled) {
      return res.json({
        booking: {
          id: result.booking.id,
          reference: result.booking.reference,
          productType: result.booking.product_type,
          status: "cancelled",
          currency: result.booking.currency,
          totalCents: result.booking.total_cents,
          contact: { name: result.booking.contact_name, phone: result.booking.contact_phone, email: result.booking.contact_email },
          notes: result.booking.notes,
          createdAt: result.booking.created_at,
          updatedAt: result.booking.updated_at,
          expiresAt: result.booking.expires_at,
          confirmedAt: result.booking.confirmed_at,
          cancelledAt: result.booking.cancelled_at,
          payments: [],
        },
      });
    }

    return res.json({
      booking: {
        id: result.booking.id,
        reference: result.booking.reference,
        productType: result.booking.product_type,
        status: "cancelled",
        currency: result.booking.currency,
        totalCents: result.booking.total_cents,
        contact: { name: result.booking.contact_name, phone: result.booking.contact_phone, email: result.booking.contact_email },
        notes: result.booking.notes,
        createdAt: result.booking.created_at,
        updatedAt: result.now,
        expiresAt: result.booking.expires_at,
        confirmedAt: result.booking.confirmed_at,
        cancelledAt: result.now,
        payments: [],
      },
    });
  } catch (error) {
    if (error instanceof ApiErr) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    console.error("Database error cancelling booking:", error);
    return res.status(500).json({ error: { code: "internal_error", message: "Could not cancel booking." } });
  }
});

// ---------------------------------------------------------------------------
// POST /api/v1/bookings/hotel - Hotel booking (preserved, auth required)
// ---------------------------------------------------------------------------

router.post("/hotel", async (req, res) => {
  const session = await requireSession(req, res);
  if (!session) return;

  const { roomTypeId, checkIn, checkOut, rooms, adults, children, contact, notes } = req.body;

  const roomResult = await pool.query("SELECT * FROM room_types WHERE id = $1", [roomTypeId]);
  if (roomResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "That room type does not exist." } });
  }

  const roomType = roomResult.rows[0];
  const nights = (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24);
  const totalCents = roomType.price_per_night_cents * nights * rooms;
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
  const bookingId = newId();
  const reference = "BP-" + newId().slice(0, 5).toUpperCase();

  await pool.query("BEGIN");
  try {
    await pool.query(
      `INSERT INTO bookings (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone, contact_email, notes, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'hotel', 'pending', $4, $5, $6, $7, $8, $9, $10, $10, $10)`,
      [bookingId, reference, session.user_id, roomType.currency, totalCents, contact.name, contact.phone, contact.email, notes, expiresAt],
    );

    await pool.query(
      `INSERT INTO booking_rooms (id, booking_id, room_type_id, check_in, check_out, rooms, adults, children, nightly_rate_cents, nights, subtotal_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [newId(), bookingId, roomTypeId, checkIn, checkOut, rooms, adults, children, roomType.price_per_night_cents, nights, totalCents],
    );

    await pool.query("COMMIT");
  } catch (error) {
    await pool.query("ROLLBACK").catch(() => {});
    throw error;
  }

  return res.status(201).json({
    booking: {
      id: bookingId,
      reference,
      productType: "hotel",
      status: "pending",
      currency: roomType.currency,
      totalCents,
      contact: { name: contact.name, phone: contact.phone, email: contact.email },
      notes,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      expiresAt,
      confirmedAt: null,
      cancelledAt: null,
      hotel: {
        hotel: { slug: "", name: "", image: "", address: "", city: "" },
        roomType: { id: roomTypeId, name: roomType.name },
        checkIn,
        checkOut,
        rooms,
        adults,
        children,
        nightlyRateCents: roomType.price_per_night_cents,
        subtotalCents: totalCents,
      },
      payments: [],
    },
  });
});

export default router;
