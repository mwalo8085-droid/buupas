import { randomBytes } from "node:crypto";
import { all, isoFromNow, newId, nowIso, one, run, transaction } from "../db";
import { badRequest, conflict, notFound } from "../http";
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
};

type SeatRequest = {
  seatNumber: number;
  passengerName: string;
  passengerPhone: string | null;
};

function generateReference(): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = `BP-${randomBytes(5).toString("hex").toUpperCase()}`;
    const existing = one<{ id: string }>("SELECT id FROM bookings WHERE reference = ?", reference);
    if (!existing) return reference;
  }
  throw new Error("Unable to allocate a unique booking reference");
}

function parseContact(body: Record<string, unknown>) {
  const contact = requiredObject(body, "contact");
  return {
    name: requiredString(contact, "name", { min: 2, max: 100 }),
    phone: normalizePhone(requiredString(contact, "phone", { max: 30 }), "contact.phone"),
    email: optionalEmail(contact, "email"),
  };
}

function parseSeatRequests(body: Record<string, unknown>, totalSeats: number): SeatRequest[] {
  const items = requiredArray(body, "seats", { min: 1, max: 6 });
  const seats = items.map((raw, index) => {
    const field = `seats[${index}]`;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      throw badRequest(`"${field}" must be an object.`, { field });
    }
    const item = raw as Record<string, unknown>;
    const passengerPhone = optionalString(item, "passengerPhone", { max: 30 });
    return {
      seatNumber: requiredNumber(item, "seatNumber", { min: 1, max: totalSeats }),
      passengerName: requiredString(item, "passengerName", { min: 2, max: 100 }),
      passengerPhone: passengerPhone ? normalizePhone(passengerPhone, `${field}.passengerPhone`) : null,
    };
  });

  const unique = new Set(seats.map((seat) => seat.seatNumber));
  if (unique.size !== seats.length) {
    throw badRequest("Each seat can only be selected once.", { field: "seats" });
  }
  return seats;
}

export function getBookingRow(reference: string): BookingRow | undefined {
  return one<BookingRow>("SELECT * FROM bookings WHERE reference = ?", reference.toUpperCase());
}

/** Ensures the booking belongs to the signed-in user without leaking existence. */
function ownedBooking(reference: string, userId: string): BookingRow {
  const booking = getBookingRow(reference);
  if (!booking || booking.user_id !== userId) throw notFound("Booking not found.");
  return booking;
}

export function createBusBooking(userId: string, body: Record<string, unknown>) {
  const scheduleId = requiredString(body, "scheduleId", { max: 100 });
  const travelDate = requireTravelDate(requiredString(body, "travelDate", { max: 10 }), "travelDate");
  const contact = parseContact(body);
  const notes = optionalString(body, "notes", { max: 500 });

  const schedule = getSchedule(scheduleId);
  if (!schedule) throw notFound("That bus trip does not exist.");

  const seats = parseSeatRequests(body, schedule.total_seats);
  expireStaleBookings();

  const placeholders = seats.map(() => "?").join(", ");
  const taken = all<{ seat_number: number }>(
    `SELECT seat_number FROM booking_seats
     WHERE schedule_id = ? AND travel_date = ? AND seat_number IN (${placeholders})`,
    schedule.id,
    travelDate,
    ...seats.map((seat) => seat.seatNumber),
  );
  if (taken.length > 0) {
    throw conflict("seat_unavailable", "Some of the selected seats are already booked.", {
      seats: taken.map((seat) => seat.seat_number),
    });
  }

  const bookingId = newId();
  const reference = generateReference();
  const now = nowIso();
  const expiresAt = isoFromNow(BUS_HOLD_MS);
  const totalCents = schedule.price_cents * seats.length;

  try {
    transaction(() => {
      run(
        `INSERT INTO bookings
           (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone,
            contact_email, notes, expires_at, confirmed_at, cancelled_at, created_at, updated_at)
         VALUES (?, ?, ?, 'bus', 'pending', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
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
      );

      for (const seat of seats) {
        run(
          `INSERT INTO booking_seats
             (id, booking_id, schedule_id, travel_date, seat_number, passenger_name, passenger_phone, price_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          newId(),
          bookingId,
          schedule.id,
          travelDate,
          seat.seatNumber,
          seat.passengerName,
          seat.passengerPhone,
          schedule.price_cents,
        );
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("booking_seats")) {
      throw conflict("seat_unavailable", "Some of the selected seats were just booked. Choose different seats.");
    }
    throw error;
  }

  return getBooking(reference, userId);
}

export function createHotelBooking(userId: string, body: Record<string, unknown>) {
  const roomTypeId = requiredString(body, "roomTypeId", { max: 100 });
  const stay = validateStay(
    requiredString(body, "checkIn", { max: 10 }),
    requiredString(body, "checkOut", { max: 10 }),
  );
  if (!stay) throw badRequest('"checkIn" and "checkOut" are required.');

  const rooms = requiredNumber(body, "rooms", { min: 1, max: 5 });
  const adults = requiredNumber(body, "adults", { min: 1, max: 10 });
  const children = optionalNumber(body, "children", { min: 0, max: 10 }) ?? 0;
  const contact = parseContact(body);
  const notes = optionalString(body, "notes", { max: 500 });

  const roomType = getRoomType(roomTypeId);
  if (!roomType) throw notFound("That room type does not exist.");

  if (roomType.max_adults * rooms < adults) {
    throw badRequest(`This room sleeps up to ${roomType.max_adults} adult(s) per room.`, { field: "adults" });
  }
  if (roomType.max_children * rooms < children) {
    throw badRequest(`This room allows up to ${roomType.max_children} child(ren) per room.`, { field: "children" });
  }

  expireStaleBookings();
  const available = countAvailableRooms(roomTypeId, stay);
  if (available < rooms) {
    throw conflict("room_unavailable", "Not enough rooms are available for those dates.", {
      roomsAvailable: available,
    });
  }

  const bookingId = newId();
  const reference = generateReference();
  const now = nowIso();
  const totalCents = roomType.price_per_night_cents * stay.nights * rooms;

  try {
    transaction(() => {
      run(
        `INSERT INTO bookings
           (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone,
            contact_email, notes, expires_at, confirmed_at, cancelled_at, created_at, updated_at)
         VALUES (?, ?, ?, 'hotel', 'pending', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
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
      );

      run(
        `INSERT INTO booking_rooms
           (id, booking_id, room_type_id, check_in, check_out, rooms, adults, children,
            nightly_rate_cents, nights, subtotal_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      throw conflict("room_unavailable", "Those rooms were just taken. Try different dates.");
    }
    throw error;
  }

  return getBooking(reference, userId);
}

export function listBookings(userId: string, status?: string) {
  if (status && !["pending", "confirmed", "cancelled", "expired"].includes(status)) {
    throw badRequest('"status" must be one of: pending, confirmed, cancelled, expired.');
  }

  expireStaleBookings();
  const rows = status
    ? all<BookingRow>(
        "SELECT * FROM bookings WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 100",
        userId,
        status,
      )
    : all<BookingRow>(
        "SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC LIMIT 100",
        userId,
      );

  return rows.map((row) => buildBookingDetail(row));
}

export function listAllBookings(status?: string) {
  const rows = status
    ? all<BookingRow>(
        "SELECT * FROM bookings WHERE status = ? ORDER BY created_at DESC LIMIT 100",
        status,
      )
    : all<BookingRow>("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100");

  return rows.map((row) => buildBookingDetail(row));
}

export function getBooking(reference: string, userId: string) {
  return buildBookingDetail(ownedBooking(reference, userId));
}

export function cancelBooking(reference: string, userId: string) {
  const booking = ownedBooking(reference, userId);

  if (booking.status === "cancelled") {
    return buildBookingDetail(booking);
  }
  if (booking.status === "expired") {
    throw conflict("booking_expired", "This booking has expired and cannot be cancelled.");
  }

  const now = nowIso();
  transaction(() => {
    run(
      "UPDATE bookings SET status = 'cancelled', cancelled_at = ?, updated_at = ? WHERE id = ?",
      now,
      now,
      booking.id,
    );
    // Free bus seats; hotel inventory is derived from booking status.
    run("DELETE FROM booking_seats WHERE booking_id = ?", booking.id);
    run(
      "UPDATE payments SET status = 'refunded', completed_at = ? WHERE booking_id = ? AND status = 'succeeded'",
      now,
      booking.id,
    );
    run(
      "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
      "Booking was cancelled before payment completed.",
      now,
      booking.id,
    );
  });

  return getBooking(reference, userId);
}

function buildBookingDetail(booking: BookingRow): BookingDetail {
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
    const seats = all<{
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
          departureAt: tripInstants(first.travel_date, first.depart_time, first.duration_min).departureAt,
          arrivalAt: tripInstants(first.travel_date, first.depart_time, first.duration_min).arrivalAt,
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
    const room = one<{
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

  detail.payments = all<{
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

export { BUS_HOLD_MS, HOTEL_HOLD_MS };
