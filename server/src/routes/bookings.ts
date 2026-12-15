import { Router } from "express";
import { pool } from "../db";
import { nowIso, newId } from "../db";

const router = Router();

// GET /api/v1/bookings - List user's bookings
router.get("/", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const sessionResult = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = sessionResult.rows[0];
  const { status } = req.query;

  let query = "SELECT * FROM bookings WHERE user_id = $1";
  const params: any[] = [session.user_id];

  if (status) {
    params.push(status);
    query += ` AND status = $${params.length}`;
  }

  query += " ORDER BY created_at DESC LIMIT 100";

  const result2 = await pool.query(query, params);

  return res.json({
    bookings: result2.rows.map((row) => ({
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

// POST /api/v1/bookings/bus
router.post("/bus", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const sessionResult = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = sessionResult.rows[0];
  const { scheduleId, travelDate, seats, contact, notes } = req.body;

  // Validate schedule exists
  const scheduleResult = await pool.query("SELECT * FROM schedules WHERE id = $1", [scheduleId]);
  if (scheduleResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "That bus trip does not exist." } });
  }

  const schedule = scheduleResult.rows[0];

  // Check seat availability
  const takenResult = await pool.query(
    "SELECT seat_number FROM booking_seats WHERE schedule_id = $1 AND travel_date = $2",
    [scheduleId, travelDate]
  );
  const takenSeats = takenResult.rows.map((r: any) => r.seat_number);
  const requestedSeats = seats.map((s: any) => s.seatNumber);
  const conflicting = requestedSeats.filter((s: any) => takenSeats.includes(s));
  if (conflicting.length > 0) {
    return res.status(409).json({
      error: { code: "seat_unavailable", message: "Some of the selected seats are already booked.", seats: conflicting },
    });
  }

  const bookingId = newId();
  const reference = "BP-" + newId().slice(0, 5).toUpperCase();
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const totalCents = schedule.price_cents * seats.length;

  await pool.query("BEGIN");
  try {
    await pool.query(
      `INSERT INTO bookings (id, reference, user_id, product_type, status, currency, total_cents, contact_name, contact_phone, contact_email, notes, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'bus', 'pending', $4, $5, $6, $7, $8, $9, $10, $10, $10)`,
      [bookingId, reference, session.user_id, schedule.currency, totalCents, contact.name, contact.phone, contact.email, notes, expiresAt]
    );

    for (const seat of seats) {
      await pool.query(
        `INSERT INTO booking_seats (id, booking_id, schedule_id, travel_date, seat_number, passenger_name, passenger_phone, price_cents)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [newId(), bookingId, scheduleId, travelDate, seat.seatNumber, seat.passengerName, seat.passengerPhone, schedule.price_cents]
      );
    }

    await pool.query("COMMIT");
  } catch (error) {
    await pool.query("ROLLBACK");
    throw error;
  }

  return res.status(201).json({
    booking: {
      id: bookingId,
      reference,
      productType: "bus",
      status: "pending",
      currency: schedule.currency,
      totalCents,
      contact: {
        name: contact.name,
        phone: contact.phone,
        email: contact.email,
      },
      notes,
      createdAt: now,
      updatedAt: now,
      expiresAt,
      confirmedAt: null,
      cancelledAt: null,
      bus: {
        travelDate,
        departureAt: schedule.depart_time,
        arrivalTime: schedule.depart_time,
        operatorName: schedule.operator_name || "Unknown",
        route: { from: "", to: "" },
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
});

// POST /api/v1/bookings/hotel
router.post("/hotel", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const sessionResult = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = sessionResult.rows[0];
  const { roomTypeId, checkIn, checkOut, rooms, adults, children, contact, notes } = req.body;

  // Validate room type exists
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
      [bookingId, reference, session.user_id, roomType.currency, totalCents, contact.name, contact.phone, contact.email, notes, expiresAt]
    );

    await pool.query(
      `INSERT INTO booking_rooms (id, booking_id, room_type_id, check_in, check_out, rooms, adults, children, nightly_rate_cents, nights, subtotal_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [newId(), bookingId, roomTypeId, checkIn, checkOut, rooms, adults, children, roomType.price_per_night_cents, nights, totalCents]
    );

    await pool.query("COMMIT");
  } catch (error) {
    await pool.query("ROLLBACK");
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
      contact: {
        name: contact.name,
        phone: contact.phone,
        email: contact.email,
      },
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

// GET /api/v1/bookings/:reference
router.get("/:reference", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const sessionResult = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = sessionResult.rows[0];
  const { reference } = req.params;

  const bookingResult = await pool.query("SELECT * FROM bookings WHERE reference = $1", [reference]);
  if (bookingResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  const booking = bookingResult.rows[0];

  // Check ownership
  if (booking.user_id !== session.user_id) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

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

// POST /api/v1/bookings/:reference/cancel
router.post("/:reference/cancel", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const sessionResult = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = sessionResult.rows[0];
  const { reference } = req.params;

  const bookingResult = await pool.query("SELECT * FROM bookings WHERE reference = $1", [reference]);
  if (bookingResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  const booking = bookingResult.rows[0];

  // Check ownership
  if (booking.user_id !== session.user_id) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  if (booking.status === "cancelled") {
    return res.json({
      booking: {
        id: booking.id,
        reference: booking.reference,
        productType: booking.product_type,
        status: "cancelled",
        currency: booking.currency,
        totalCents: booking.total_cents,
        contact: { name: booking.contact_name, phone: booking.contact_phone, email: booking.contact_email },
        notes: booking.notes,
        createdAt: booking.created_at,
        updatedAt: booking.updated_at,
        expiresAt: booking.expires_at,
        confirmedAt: booking.confirmed_at,
        cancelledAt: booking.cancelled_at,
        payments: [],
      },
    });
  }

  if (booking.status === "expired") {
    return res.status(409).json({ error: { code: "booking_expired", message: "This booking has expired and cannot be cancelled." } });
  }

  const now = nowIso();
  await pool.query("UPDATE bookings SET status = $1, cancelled_at = $2, updated_at = $2 WHERE id = $3", ["cancelled", now, booking.id]);
  await pool.query("DELETE FROM booking_seats WHERE booking_id = $1", [booking.id]);
  await pool.query("UPDATE payments SET status = 'failed', failure_reason = $1, completed_at = $2 WHERE booking_id = $3 AND status = 'pending'", ["Booking was cancelled before payment completed.", now, booking.id]);

  return res.json({
    booking: {
      id: booking.id,
      reference: booking.reference,
      productType: booking.product_type,
      status: "cancelled",
      currency: booking.currency,
      totalCents: booking.total_cents,
      contact: { name: booking.contact_name, phone: booking.contact_phone, email: booking.contact_email },
      notes: booking.notes,
      createdAt: booking.created_at,
      updatedAt: now,
      expiresAt: booking.expires_at,
      confirmedAt: booking.confirmed_at,
      cancelledAt: now,
      payments: [],
    },
  });
});

export default router;
