import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  all,
  isoFromNow,
  newId,
  nowIso,
  one,
  run,
  sqliteToPostgres,
  transaction,
  type SqlValue,
} from "../db-pg";
import type { PoolClient } from "pg";
import { badRequest, conflict, notFound, unauthorized } from "../http";
import { tripInstants } from "../time";
import {
  optionalEmail,
  optionalNumber,
  optionalString,
  requiredArray,
  requiredNumber,
  requiredObject,
  requiredString,
} from "../validate";
import { normalizePhone } from "../auth";
import { getSchedule, requireTravelDate } from "./bus";
import { countAvailableRooms, getRoomType, validateStay } from "./hotels";
import { expireStaleBookings } from "./maintenance";
import type { BookingDetail } from "@/types/api";

const BUS_HOLD_MS = 15 * 60 * 1000;
const HOTEL_HOLD_MS = 20 * 60 * 1000;

export type BookingRow = {
  id: string;
  reference: string;
  user_id: string | null;
  product_type: "bus" | "hotel";
  status: "pending" | "confirmed" | "cancelled" | "expired";
  currency: string;
  total_cents: number;
  contact_name: string;
  contact_phone: string;
  contact_email: string | null;
  notes: string | null;
  expires_at: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
  confirmed_by: string | null;
  access_token_hash: string | null;
  created_at: string;
  updated_at: string;
};

type SeatRequest = {
  seatNumber: number;
  passengerName: string;
  passengerPhone: string | null;
};

async function generateReference(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = `BP-${randomBytes(5).toString("hex").toUpperCase()}`;
    const existing = await one<{ id: string }>(
      "SELECT id FROM bookings WHERE reference = ?",
      reference,
    );
    if (!existing) return reference;
  }
  throw new Error("Unable to allocate a unique booking reference");
}

function generateAccessToken(): string {
  return `bpt_${randomBytes(32).toString("hex")}`;
}

function createAccessTokenHash(token: string): string {
  const crypto = require("node:crypto");
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function verifyAccessToken(
  reference: string,
  token: string,
): Promise<boolean> {
  const booking = await getBookingRow(reference);
  if (!booking || !booking.access_token_hash) return false;
  const expectedHash = createAccessTokenHash(token);
  if (expectedHash.length !== booking.access_token_hash.length) return false;
  return timingSafeEqual(
    Buffer.from(expectedHash, "utf8"),
    Buffer.from(booking.access_token_hash, "utf8"),
  );
}

async function checkIdempotencyKey(
  key: string,
): Promise<{
  bookingReference: string | null;
  responseBody: string | null;
} | null> {
  const row = await one<{
    booking_reference: string | null;
    response_body: string | null;
  }>(
    "SELECT booking_reference, response_body FROM idempotency_keys WHERE key = ?",
    key,
  );
  if (!row) return null;
  return {
    bookingReference: row.booking_reference,
    responseBody: row.response_body,
  };
}

async function storeIdempotencyKey(
  key: string,
  payloadHash: string,
  bookingReference: string,
  responseBody: string,
): Promise<void> {
  await run(
    "INSERT INTO idempotency_keys (key, payload_hash, booking_reference, response_body, created_at) VALUES (?, ?, ?, ?, ?)",
    key,
    payloadHash,
    bookingReference,
    responseBody,
    nowIso(),
  );
}

function parseContact(body: Record<string, unknown>) {
  const contact = requiredObject(body, "contact");
  return {
    name: requiredString(contact, "name", { min: 2, max: 100 }),
    phone: normalizePhone(
      requiredString(contact, "phone", { max: 30 }),
      "contact.phone",
    ),
    email: optionalEmail(contact, "email"),
  };
}

function parseSeatRequests(
  body: Record<string, unknown>,
  totalSeats: number,
): SeatRequest[] {
  const items = requiredArray(body, "seats", { min: 1, max: 6 });
  const seats = items.map((raw, index) => {
    const field = `seats[${index}]`;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      throw badRequest(`"${field}" must be an object.`, { field });
    }
    const item = raw as Record<string, unknown>;
    const passengerPhone = optionalString(item, "passengerPhone", { max: 30 });
    return {
      seatNumber: requiredNumber(item, "seatNumber", {
        min: 1,
        max: totalSeats,
      }),
      passengerName: requiredString(item, "passengerName", {
        min: 2,
        max: 100,
      }),
      passengerPhone: passengerPhone
        ? normalizePhone(passengerPhone, `${field}.passengerPhone`)
        : null,
    };
  });

  const unique = new Set(seats.map((seat) => seat.seatNumber));
  if (unique.size !== seats.length) {
    throw badRequest("Each seat can only be selected once.", {
      field: "seats",
    });
  }
  return seats;
}

export async function getBookingRow(
  reference: string,
): Promise<BookingRow | undefined> {
  return await one<BookingRow>(
    "SELECT * FROM bookings WHERE reference = ?",
    reference.toUpperCase(),
  );
}

async function ownedBooking(
  reference: string,
  userId: string,
): Promise<BookingRow> {
  const booking = await getBookingRow(reference);
  if (!booking || booking.user_id !== userId)
    throw notFound("Booking not found.");
  return booking;
}

export async function createBusBooking(
  userId: string | null,
  body: Record<string, unknown>,
  idempotencyKey?: string,
) {
  const scheduleId = requiredString(body, "scheduleId", { max: 100 });
  const travelDate = await requireTravelDate(
    requiredString(body, "travelDate", { max: 10 }),
    "travelDate",
  );
  const contact = parseContact(body);
  const notes = optionalString(body, "notes", { max: 500 });

  // Idempotency: check if this key was already used
  if (idempotencyKey) {
    const existing = await checkIdempotencyKey(idempotencyKey);
    if (existing?.bookingReference) {
      const existingBooking = await getBookingRow(existing.bookingReference);
      if (existingBooking) {
        const detail = await buildBookingDetail(existingBooking);
        return { ...detail, accessToken: undefined };
      }
    }
  }

  const schedule = await getSchedule(scheduleId);
  if (!schedule) throw notFound("That bus trip does not exist.");

  const seats = parseSeatRequests(body, schedule.total_seats);
  await expireStaleBookings();

  const placeholders = seats.map(() => "?").join(", ");
  const taken = await all<{ seat_number: number }>(
    `SELECT seat_number FROM booking_seats
     WHERE schedule_id = ? AND travel_date = ? AND seat_number IN (${placeholders})`,
    schedule.id,
    travelDate,
    ...seats.map((seat) => seat.seatNumber),
  );
  if (taken.length > 0) {
    throw conflict(
      "seat_unavailable",
      "Some of the selected seats are already booked.",
      {
        seats: taken.map((seat) => seat.seat_number),
      },
    );
  }

  const bookingId = newId();
  const reference = await generateReference();
  const now = nowIso();
  const expiresAt = isoFromNow(BUS_HOLD_MS);
  const totalCents = schedule.price_cents * seats.length;

  // Generate access token for guest bookings (plaintext returned once, hash stored)
  const accessToken = userId ? null : generateAccessToken();
  const accessTokenHash = accessToken
    ? createAccessTokenHash(accessToken)
    : null;

  try {
    await transaction(async (client: PoolClient) => {
      // Lock the schedule row to prevent concurrent seat allocation races
      await client.query(
        sqliteToPostgres("SELECT id FROM schedules WHERE id = ? FOR UPDATE"),
        [scheduleId],
      );

      // Re-check seat availability inside the lock
      const placeholders = seats.map(() => "?").join(", ");
      const taken = await all<{ seat_number: number }>(
        `
SELECT seat_number FROM booking_seats
         WHERE schedule_id = ? AND travel_date = ? AND seat_number IN (${placeholders})`,
        schedule.id,
        travelDate,
        ...seats.map((seat) => seat.seatNumber),
      );
      if (taken.length > 0) {
        throw conflict(
          "seat_unavailable",
          "Some of the selected seats were just booked. Choose different seats.",
          {
            seats: taken.map((seat) => seat.seat_number),
          },
        );
      }

      await client.query(
        sqliteToPostgres(
          `INSERT INTO bookings
             (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone,
              contact_email, notes, expires_at, confirmed_at, cancelled_at, created_at, updated_at, access_token_hash)
            VALUES (?, ?, ?, 'bus', 'pending', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
        ),
        [
          bookingId,
          reference,
          userId,
          schedule.currency,
          totalCents,
          contact.name,
          contact.phone,
          contact.email,
          notes,
          expiresAt,
          now,
          now,
          accessTokenHash,
        ],
      );

      for (const seat of seats) {
        await client.query(
          sqliteToPostgres(
            `INSERT INTO booking_seats
               (id, booking_id, schedule_id, travel_date, seat_number, passenger_name, passenger_phone, price_cents)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          ),
          [
            newId(),
            bookingId,
            schedule.id,
            travelDate,
            seat.seatNumber,
            seat.passengerName,
            seat.passengerPhone,
            schedule.price_cents,
          ],
        );
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("booking_seats")) {
      throw conflict(
        "seat_unavailable",
        "Some of the selected seats were just booked. Choose different seats.",
      );
    }
    throw error;
  }

  // Store idempotency key after successful creation
  if (idempotencyKey) {
    const payloadHash = createAccessTokenHash(JSON.stringify(body));
    const responseBody = JSON.stringify({ booking: { reference } });
    await storeIdempotencyKey(
      idempotencyKey,
      payloadHash,
      reference,
      responseBody,
    );
  }

  const detail = await getBooking(reference, userId, accessToken);
  return { ...detail, accessToken };
}

export async function createHotelBooking(
  userId: string | null,
  body: Record<string, unknown>,
) {
  const roomTypeId = requiredString(body, "roomTypeId", { max: 100 });
  const stay = await validateStay(
    requiredString(body, "checkIn", { max: 10 }),
    requiredString(body, "checkOut", { max: 10 }),
  );
  if (!stay) throw badRequest('"checkIn" and "checkOut" are required.');

  const rooms = requiredNumber(body, "rooms", { min: 1, max: 5 });
  const adults = requiredNumber(body, "adults", { min: 1, max: 10 });
  const children = optionalNumber(body, "children", { min: 0, max: 10 }) ?? 0;
  const contact = parseContact(body);
  const notes = optionalString(body, "notes", { max: 500 });

  const roomType = await getRoomType(roomTypeId);
  if (!roomType) throw notFound("That room type does not exist.");

  if (roomType.max_adults * rooms < adults) {
    throw badRequest(
      `This room sleeps up to ${roomType.max_adults} adult(s) per room.`,
      { field: "adults" },
    );
  }
  if (roomType.max_children * rooms < children) {
    throw badRequest(
      `This room allows up to ${roomType.max_children} child(ren) per room.`,
      { field: "children" },
    );
  }

  await expireStaleBookings();
  const available = await countAvailableRooms(roomTypeId, stay);
  if (available < rooms) {
    throw conflict(
      "room_unavailable",
      "Not enough rooms are available for those dates.",
      {
        roomsAvailable: available,
      },
    );
  }

  const bookingId = newId();
  const reference = await generateReference();
  const now = nowIso();
  const totalCents = roomType.price_per_night_cents * stay.nights * rooms;

  try {
    await transaction(async (client: PoolClient) => {
      await client.query(
        sqliteToPostgres(
          `INSERT INTO bookings
             (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone,
              contact_email, notes, expires_at, confirmed_at, cancelled_at, created_at, updated_at)
           VALUES (?, ?, ?, 'hotel', 'pending', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
        ),
        [
          bookingId,
          reference,
          userId,
          roomType.currency,
          totalCents,
          contact.name,
          contact.phone,
          contact.email,
          notes,
          isoFromNow(HOTEL_HOLD_MS),
          now,
          now,
        ],
      );

      await client.query(
        sqliteToPostgres(
          `INSERT INTO booking_rooms
             (id, booking_id, room_type_id, check_in, check_out, rooms, adults, children,
              nightly_rate_cents, nights, subtotal_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ),
        [
          newId(),
          bookingId,
          roomTypeId,
          stay.checkIn,
          stay.checkOut,
          rooms,
          adults,
          children,
          roomType.price_per_night_cents,
          stay.nights,
          totalCents,
        ],
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      throw conflict(
        "room_unavailable",
        "Those rooms were just taken. Try different dates.",
      );
    }
    throw error;
  }

  return await getBooking(reference, userId, undefined);
}

export async function listBookings(
  userId: string,
  status?: string,
): Promise<BookingDetail[]> {
  if (
    status &&
    !["pending", "confirmed", "cancelled", "expired"].includes(status)
  ) {
    throw badRequest(
      '"status" must be one of: pending, confirmed, cancelled, expired.',
    );
  }

  await expireStaleBookings();
  const rows = status
    ? await all<BookingRow>(
        "SELECT * FROM bookings WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 100",
        userId,
        status,
      )
    : await all<BookingRow>(
        "SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC LIMIT 100",
        userId,
      );

  return Promise.all(rows.map((row) => buildBookingDetail(row)));
}

export async function listAllBookings(
  status?: string,
): Promise<BookingDetail[]> {
  const rows = status
    ? await all<BookingRow>(
        "SELECT * FROM bookings WHERE status = ? ORDER BY created_at DESC LIMIT 100",
        status,
      )
    : await all<BookingRow>(
        "SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100",
      );

  return Promise.all(rows.map((row) => buildBookingDetail(row)));
}

export async function getBooking(
  reference: string,
  userId?: string | null,
  accessToken?: string | null,
): Promise<BookingDetail> {
  let booking: BookingRow;
  if (userId) {
    booking = await ownedBooking(reference, userId);
  } else {
    const row = await getBookingRow(reference);
    if (!row) throw notFound("Booking not found.");
    if (row.access_token_hash) {
      // Bus guest bookings carry an access token; reference alone is never sufficient.
      if (!accessToken) {
        throw unauthorized(
          "Access token is required for guest booking access.",
        );
      }
      const valid = await verifyAccessToken(reference, accessToken);
      if (!valid) {
        throw unauthorized("Invalid access token for this booking.");
      }
    }
    // Hotel guest bookings have no access_token_hash; reference access is preserved.
    booking = row;
  }
  return await buildBookingDetail(booking);
}

export async function cancelBooking(
  reference: string,
  userId?: string | null,
  accessToken?: string | null,
): Promise<BookingDetail> {
  let booking: BookingRow;
  if (userId) {
    booking = await ownedBooking(reference, userId);
  } else {
    const row = await getBookingRow(reference);
    if (!row) throw notFound("Booking not found.");
    if (row.access_token_hash) {
      if (!accessToken) {
        throw unauthorized(
          "Access token is required for guest booking cancellation.",
        );
      }
      const valid = await verifyAccessToken(reference, accessToken);
      if (!valid) {
        throw unauthorized("Invalid access token for this booking.");
      }
    }
    booking = row;
  }

  if (booking.status === "cancelled") {
    return await buildBookingDetail(booking);
  }
  if (booking.status === "expired") {
    throw conflict(
      "booking_expired",
      "This booking has expired and cannot be cancelled.",
    );
  }

  const now = nowIso();
  await transaction(async (client: PoolClient) => {
    await client.query(
      sqliteToPostgres(
        "UPDATE bookings SET status = 'cancelled', cancelled_at = ?, updated_at = ? WHERE id = ?",
      ),
      [now, now, booking.id],
    );
    await client.query(
      sqliteToPostgres("DELETE FROM booking_seats WHERE booking_id = ?"),
      [booking.id],
    );
    await client.query(
      sqliteToPostgres(
        "UPDATE payments SET status = 'refunded', completed_at = ? WHERE booking_id = ? AND status = 'succeeded'",
      ),
      [now, booking.id],
    );
    await client.query(
      sqliteToPostgres(
        "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
      ),
      ["Booking was cancelled before payment completed.", now, booking.id],
    );
  });

  return await getBooking(reference, userId, accessToken);
}

async function buildBookingDetail(booking: BookingRow): Promise<BookingDetail> {
  const detail: BookingDetail = {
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
  };

  if (booking.product_type === "bus") {
    const seats = await all<{
      seat_number: number;
      passenger_name: string;
      passenger_phone: string | null;
      price_cents: number;
      travel_date: string;
      depart_time: string;
      duration_min: number;
      bus_class: string;
      operator_name: string;
      origin_name: string;
      destination_name: string;
    }>(
      `SELECT bs.seat_number, bs.passenger_name, bs.passenger_phone, bs.price_cents, bs.travel_date,
              sch.depart_time, rt.duration_min, sch.bus_class,
              o.name AS operator_name, oc.name AS origin_name, dc.name AS destination_name
         FROM booking_seats bs
         JOIN schedules sch ON sch.id = bs.schedule_id
         JOIN routes rt ON rt.id = sch.route_id
         JOIN operators o ON o.id = sch.operator_id
         JOIN cities oc ON oc.id = rt.origin_city_id
         JOIN cities dc ON dc.id = rt.destination_city_id
         WHERE bs.booking_id = ?
         ORDER BY bs.seat_number`,
      booking.id,
    );

    const first = seats[0];
    detail.bus = first
      ? {
          travelDate: first.travel_date,
          departureAt: tripInstants(
            first.travel_date,
            first.depart_time,
            first.duration_min,
          ).departureAt,
          arrivalAt: tripInstants(
            first.travel_date,
            first.depart_time,
            first.duration_min,
          ).arrivalAt,
          operatorName: first.operator_name,
          route: { from: first.origin_name, to: first.destination_name },
          busClass: first.bus_class,
          seats: seats.map((seat) => ({
            seatNumber: seat.seat_number,
            passengerName: seat.passenger_name,
            passengerPhone: seat.passenger_phone,
            priceCents: seat.price_cents,
          })),
        }
      : null;
  }

  if (booking.product_type === "hotel") {
    const room = await one<{
      room_type_id: string;
      room_name: string;
      check_in: string;
      check_out: string;
      rooms: number;
      adults: number;
      children: number;
      nightly_rate_cents: number;
      nights: number;
      subtotal_cents: number;
      hotel_slug: string;
      hotel_name: string;
      hotel_image: string;
      hotel_address: string;
      city_name: string;
    }>(
      `SELECT br.room_type_id, rt.name AS room_name, br.check_in, br.check_out, br.rooms, br.adults, br.children,
              br.nightly_rate_cents, br.nights, br.subtotal_cents,
              h.slug AS hotel_slug, h.name AS hotel_name, h.image AS hotel_image,
              h.address AS hotel_address, c.name AS city_name
         FROM booking_rooms br
         JOIN room_types rt ON rt.id = br.room_type_id
         JOIN hotels h ON h.id = rt.hotel_id
         JOIN cities c ON c.id = h.city_id
         WHERE br.booking_id = ?`,
      booking.id,
    );

    detail.hotel = room
      ? {
          hotel: {
            slug: room.hotel_slug,
            name: room.hotel_name,
            image: room.hotel_image,
            address: room.hotel_address,
            city: room.city_name,
          },
          roomType: { id: room.room_type_id, name: room.room_name },
          checkIn: room.check_in,
          checkOut: room.check_out,
          nights: room.nights,
          rooms: room.rooms,
          adults: room.adults,
          children: room.children,
          nightlyRateCents: room.nightly_rate_cents,
          subtotalCents: room.subtotal_cents,
        }
      : null;
  }

  detail.payments = (
    await all<{
      id: string;
      provider: string;
      status: string;
      amount_cents: number;
      currency: string;
      phone: string | null;
      provider_ref: string | null;
      failure_reason: string | null;
      created_at: string;
      completed_at: string | null;
    }>(
      `SELECT id, provider, status, amount_cents, currency, phone, provider_ref, failure_reason,
              created_at, completed_at
       FROM payments WHERE booking_id = ? ORDER BY created_at DESC`,
      booking.id,
    )
  ).map((payment) => ({
    id: payment.id,
    provider: payment.provider,
    status: payment.status,
    amountCents: payment.amount_cents,
    currency: payment.currency,
    phone: payment.phone,
    providerRef: payment.provider_ref,
    failureReason: payment.failure_reason,
    createdAt: payment.created_at,
    completedAt: payment.completed_at,
  }));

  return detail;
}

/* -------------------------------------------------------------------------- */
/*  Admin booking domain                                                      */
/* -------------------------------------------------------------------------- */

export type AdminBookingFilters = {
  query?: string;
  status?: string;
  paymentStatus?: string;
  routeId?: string;
  operatorId?: string;
  travelDate?: string;
  sortBy?: "reference" | "contactName" | "status" | "createdAt" | "totalCents";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

type AdminBookingRow = {
  id: string;
  reference: string;
  user_id: string;
  product_type: "bus" | "hotel";
  status: "pending" | "confirmed" | "cancelled" | "expired";
  currency: string;
  total_cents: number;
  contact_name: string;
  contact_phone: string;
  contact_email: string | null;
  notes: string | null;
  expires_at: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  payment_status: string | null;
  latest_payment_created_at: string | null;
  travel_date: string | null;
  route_id: string | null;
  route_name: string | null;
  operator_id: string | null;
  operator_name: string | null;
};

function toAdminBooking(row: AdminBookingRow): {
  id: string;
  reference: string;
  userId: string;
  productType: string;
  status: string;
  currency: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  notes: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  paymentStatus: string | null;
  latestPaymentCreatedAt: string | null;
  travelDate: string | null;
  routeId: string | null;
  routeName: string | null;
  operatorId: string | null;
  operatorName: string | null;
} {
  return {
    id: row.id,
    reference: row.reference,
    userId: row.user_id,
    productType: row.product_type,
    status: row.status,
    currency: row.currency,
    totalCents: row.total_cents,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    notes: row.notes,
    expiresAt: row.expires_at,
    confirmedAt: row.confirmed_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paymentStatus: row.payment_status,
    latestPaymentCreatedAt: row.latest_payment_created_at,
    travelDate: row.travel_date,
    routeId: row.route_id,
    routeName: row.route_name,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
  };
}

export async function listAdminBookings(
  filters: AdminBookingFilters = {},
): Promise<{
  bookings: {
    id: string;
    reference: string;
    userId: string;
    productType: string;
    status: string;
    currency: string;
    totalCents: number;
    contactName: string;
    contactPhone: string;
    contactEmail: string | null;
    notes: string | null;
    expiresAt: string | null;
    confirmedAt: string | null;
    cancelledAt: string | null;
    createdAt: string;
    updatedAt: string;
    paymentStatus: string | null;
    latestPaymentCreatedAt: string | null;
    travelDate: string | null;
    routeId: string | null;
    routeName: string | null;
    operatorId: string | null;
    operatorName: string | null;
  }[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(b.reference) LIKE ? OR LOWER(b.contact_name) LIKE ? OR LOWER(b.contact_phone) LIKE ? OR LOWER(b.contact_email) LIKE ?`,
    );
    params.push(like, like, like, like);
  }
  if (filters.status) {
    conditions.push("b.status = ?");
    params.push(filters.status);
  }
  if (filters.paymentStatus) {
    conditions.push("bp.status = ?");
    params.push(filters.paymentStatus);
  }
  if (filters.routeId) {
    conditions.push(
      "bs.schedule_id IN (SELECT id FROM schedules WHERE route_id = ?)",
    );
    params.push(filters.routeId);
  }
  if (filters.operatorId) {
    conditions.push(
      "bs.schedule_id IN (SELECT id FROM schedules WHERE operator_id = ?)",
    );
    params.push(filters.operatorId);
  }
  if (filters.travelDate) {
    conditions.push("bs.travel_date = ?");
    params.push(filters.travelDate);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "contactName"
      ? "b.contact_name"
      : filters.sortBy === "status"
        ? "b.status"
        : filters.sortBy === "totalCents"
          ? "b.total_cents"
          : filters.sortBy === "createdAt"
            ? "b.created_at"
            : "b.reference";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const countRow = await one<{ count: string }>(
    `SELECT COUNT(DISTINCT b.id) AS count FROM bookings b
     LEFT JOIN booking_seats bs ON bs.booking_id = b.id
     LEFT JOIN payments bp ON bp.booking_id = b.id AND bp.created_at = (
       SELECT MAX(created_at) FROM payments WHERE booking_id = b.id
     )
     ${where}`,
    ...params,
  );
  const total = Number(countRow?.count ?? 0);

  
const rows = await all<AdminBookingRow>(
  `SELECT b.id, b.reference, b.user_id, b.product_type, b.status, b.currency,
          b.total_cents, b.contact_name, b.contact_phone, b.contact_email, b.notes,
          b.expires_at, b.confirmed_at, b.cancelled_at, b.created_at, b.updated_at,
          MAX(bp.status) AS payment_status,
          MAX(bp.created_at) AS latest_payment_created_at,
          MAX(bs.travel_date) AS travel_date,
          MAX(sch.route_id) AS route_id,
          MAX(rt.origin_city_id || ' → ' || rt.destination_city_id) AS route_name,
          MAX(sch.operator_id) AS operator_id,
          MAX(o.name) AS operator_name
   FROM bookings b
   LEFT JOIN booking_seats bs ON bs.booking_id = b.id
   LEFT JOIN schedules sch ON sch.id = bs.schedule_id
   LEFT JOIN routes rt ON rt.id = sch.route_id
   LEFT JOIN operators o ON o.id = sch.operator_id
   LEFT JOIN payments bp ON bp.booking_id = b.id AND bp.created_at = (
     SELECT MAX(created_at) FROM payments WHERE booking_id = b.id
   )
   ${where}
   GROUP BY b.id
   ORDER BY ${sortColumn} ${sortDir}
   LIMIT ? OFFSET ?`,
  ...params,
  pageSize,
  offset,
);


  return {
    bookings: rows.map(toAdminBooking),
    total,
    page,
    pageSize,
  };
}

export async function getAdminBooking(reference: string): Promise<
  | {
      id: string;
      reference: string;
      userId: string;
      productType: string;
      status: string;
      currency: string;
      totalCents: number;
      contactName: string;
      contactPhone: string;
      contactEmail: string | null;
      notes: string | null;
      expiresAt: string | null;
      confirmedAt: string | null;
      cancelledAt: string | null;
      createdAt: string;
      updatedAt: string;
      paymentStatus: string | null;
      latestPaymentCreatedAt: string | null;
      travelDate: string | null;
      routeId: string | null;
      routeName: string | null;
      operatorId: string | null;
      operatorName: string | null;
    }
  | undefined
> {
  const row = await one<AdminBookingRow>(
    `
SELECT b.id, b.reference, b.user_id, b.product_type, b.status, b.currency,
       b.total_cents, b.contact_name, b.contact_phone, b.contact_email, b.notes,
       b.expires_at, b.confirmed_at, b.cancelled_at, b.created_at, b.updated_at,

       (SELECT p.status
        FROM payments p
        WHERE p.booking_id = b.id
        ORDER BY p.created_at DESC
        LIMIT 1) AS payment_status,

       (SELECT p.created_at
        FROM payments p
        WHERE p.booking_id = b.id
        ORDER BY p.created_at DESC
        LIMIT 1) AS latest_payment_created_at,

       (SELECT bs.travel_date
        FROM booking_seats bs
        WHERE bs.booking_id = b.id
        ORDER BY bs.travel_date
        LIMIT 1) AS travel_date,

       (SELECT sch.route_id
        FROM booking_seats bs
        JOIN schedules sch ON sch.id = bs.schedule_id
        WHERE bs.booking_id = b.id
        ORDER BY bs.travel_date, bs.schedule_id
        LIMIT 1) AS route_id,

       (SELECT rt.origin_city_id || ' → ' || rt.destination_city_id
        FROM booking_seats bs
        JOIN schedules sch ON sch.id = bs.schedule_id
        JOIN routes rt ON rt.id = sch.route_id
        WHERE bs.booking_id = b.id
        ORDER BY bs.travel_date, bs.schedule_id
        LIMIT 1) AS route_name,

       (SELECT sch.operator_id
        FROM booking_seats bs
        JOIN schedules sch ON sch.id = bs.schedule_id
        WHERE bs.booking_id = b.id
        ORDER BY bs.travel_date, bs.schedule_id
        LIMIT 1) AS operator_id,

       (SELECT o.name
        FROM booking_seats bs
        JOIN schedules sch ON sch.id = bs.schedule_id
        JOIN operators o ON o.id = sch.operator_id
        WHERE bs.booking_id = b.id
        ORDER BY bs.travel_date, bs.schedule_id
        LIMIT 1) AS operator_name

     FROM bookings b
     LEFT JOIN booking_seats bs ON bs.booking_id = b.id
     LEFT JOIN schedules sch ON sch.id = bs.schedule_id
     LEFT JOIN routes rt ON rt.id = sch.route_id
     LEFT JOIN operators o ON o.id = sch.operator_id
     LEFT JOIN payments bp ON bp.booking_id = b.id AND bp.created_at = (
       SELECT MAX(created_at) FROM payments WHERE booking_id = b.id
     )
     WHERE b.reference = ?`,
    reference.toUpperCase(),
  );
  if (!row) return undefined;
  return toAdminBooking(row);
}

export async function cancelAdminBooking(reference: string): Promise<{
  id: string;
  reference: string;
  userId: string;
  productType: string;
  status: string;
  currency: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  notes: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  paymentStatus: string | null;
}> {
  const booking = await ownedBookingForAdmin(reference);

  if (booking.status === "cancelled") {
    return await toAdminBookingSummary(booking);
  }
  if (booking.status === "expired") {
    throw conflict(
      "booking_expired",
      "This booking has expired and cannot be cancelled.",
    );
  }

  const now = nowIso();
  await transaction(async (client: PoolClient) => {
    await client.query(
      sqliteToPostgres(
        "UPDATE bookings SET status = 'cancelled', cancelled_at = ?, updated_at = ? WHERE id = ?",
      ),
      [now, now, booking.id],
    );
    await client.query(
      sqliteToPostgres("DELETE FROM booking_seats WHERE booking_id = ?"),
      [booking.id],
    );
    await client.query(
      sqliteToPostgres(
        "UPDATE payments SET status = 'refunded', completed_at = ? WHERE booking_id = ? AND status = 'succeeded'",
      ),
      [now, booking.id],
    );
    await client.query(
      sqliteToPostgres(
        "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
      ),
      ["Booking was cancelled by administrator.", now, booking.id],
    );
  });

  const updated = await ownedBookingForAdmin(reference);
  return await toAdminBookingSummary(updated);
}

export async function confirmAdminBooking(
  reference: string,
  confirmedBy: string | null,
): Promise<{
  id: string;
  reference: string;
  userId: string;
  productType: string;
  status: string;
  currency: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  notes: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  confirmedBy: string | null;
  createdAt: string;
  updatedAt: string;
  paymentStatus: string | null;
}> {
  const booking = await ownedBookingForAdmin(reference);

  if (booking.status === "confirmed") {
    return await toAdminBookingSummary(booking);
  }
  if (booking.status === "cancelled" || booking.status === "expired") {
    throw conflict(
      "booking_not_payable",
      `This booking is ${booking.status} and cannot be confirmed.`,
    );
  }

  const now = nowIso();
  await transaction(async (client: PoolClient) => {
    await client.query(
      sqliteToPostgres(
        "UPDATE bookings SET status = 'confirmed', confirmed_at = ?, confirmed_by = ?, expires_at = NULL, updated_at = ? WHERE id = ?",
      ),
      [now, confirmedBy, now, booking.id],
    );
    await client.query(
      sqliteToPostgres(
        "UPDATE payments SET status = 'succeeded', provider_ref = COALESCE(provider_ref, 'whatsapp'), completed_at = ? WHERE booking_id = ? AND status = 'pending'",
      ),
      [now, booking.id],
    );
  });

  const updated = await ownedBookingForAdmin(reference);
  return await toAdminBookingSummary(updated);
}

async function ownedBookingForAdmin(reference: string): Promise<BookingRow> {
  const booking = await getBookingRow(reference);
  if (!booking) throw notFound("Booking not found.");
  return booking;
}

async function toAdminBookingSummary(booking: BookingRow): Promise<{
  id: string;
  reference: string;
  userId: string;
  productType: string;
  status: string;
  currency: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  notes: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  confirmedBy: string | null;
  createdAt: string;
  updatedAt: string;
  paymentStatus: string | null;
}> {
  const latestPayment = await one<{ status: string | null }>(
    "SELECT status FROM payments WHERE booking_id = ? ORDER BY created_at DESC LIMIT 1",
    booking.id,
  );
  return {
    id: booking.id,
    reference: booking.reference,
    userId: booking.user_id ?? "",
    productType: booking.product_type,
    status: booking.status,
    currency: booking.currency,
    totalCents: booking.total_cents,
    contactName: booking.contact_name,
    contactPhone: booking.contact_phone,
    contactEmail: booking.contact_email,
    notes: booking.notes,
    expiresAt: booking.expires_at,
    confirmedAt: booking.confirmed_at,
    cancelledAt: booking.cancelled_at,
    confirmedBy: booking.confirmed_by,
    createdAt: booking.created_at,
    updatedAt: booking.updated_at,
    paymentStatus: latestPayment?.status ?? null,
  };
}

export { BUS_HOLD_MS, HOTEL_HOLD_MS };
