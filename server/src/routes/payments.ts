import { Router } from "express";
import { pool, nowIso, newId } from "../db";

const router: Router = Router();

// POST /api/v1/payments
router.post("/", async (req, res) => {
  const { bookingReference, provider, phone } = req.body;

  if (!bookingReference || !provider) {
    return res.status(400).json({ error: { code: "invalid_request", message: "bookingReference and provider are required" } });
  }

  const allowedProviders = ["mpesa", "airtel", "card", "whatsapp"];
  if (!allowedProviders.includes(provider)) {
    return res.status(400).json({ error: { code: "invalid_request", message: `Provider must be one of: ${allowedProviders.join(", ")}.` } });
  }

  const bookingResult = await pool.query("SELECT * FROM bookings WHERE reference = $1", [bookingReference]);
  if (bookingResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  const booking = bookingResult.rows[0];

  if (booking.status !== "pending") {
    return res.status(409).json({ error: { code: "booking_not_payable", message: `This booking is ${booking.status} and cannot be paid.` } });
  }

  // Idempotency: check for existing pending payment
  const existing = await pool.query("SELECT id FROM payments WHERE booking_id = $1 AND status = 'pending'", [booking.id]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: { code: "payment_pending", message: "A payment is already pending for this booking." } });
  }

  const paymentId = newId();
  const now = nowIso();

  await pool.query(
    `INSERT INTO payments (id, booking_id, provider, status, amount_cents, currency, phone, created_at)
     VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7)`,
    [paymentId, booking.id, provider, booking.total_cents, booking.currency, phone ?? null, now],
  );

  return res.status(201).json({
    payment: {
      id: paymentId,
      bookingReference,
      provider,
      status: "pending",
      amountCents: booking.total_cents,
      currency: booking.currency,
      phone: phone ?? null,
      providerRef: null,
      failureReason: null,
      createdAt: now,
      completedAt: null,
    },
    instructions: `Message ${process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER} on WhatsApp with your booking reference: ${bookingReference}`,
  });
});

// GET /api/v1/payments
router.get("/", async (req, res) => {
  const { bookingReference } = req.query;

  if (!bookingReference) {
    return res.status(400).json({ error: { code: "invalid_request", message: "bookingReference is required" } });
  }

  const bookingResult = await pool.query("SELECT * FROM bookings WHERE reference = $1", [bookingReference]);
  if (bookingResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Booking not found." } });
  }

  const payments = await pool.query("SELECT * FROM payments WHERE booking_id = $1 ORDER BY created_at DESC", [bookingResult.rows[0].id]);

  return res.json({
    bookings: payments.rows.map((payment) => ({
      id: payment.id,
      bookingReference,
      provider: payment.provider,
      status: payment.status,
      amountCents: payment.amount_cents,
      currency: payment.currency,
      phone: payment.phone,
      providerRef: payment.provider_ref,
      failureReason: payment.failure_reason,
      createdAt: payment.created_at,
      completedAt: payment.completed_at,
    })),
  });
});

export default router;
