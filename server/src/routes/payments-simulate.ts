import { Router } from "express";
import { pool, nowIso } from "../db";
import { confirmAdminBooking } from "../services/bookings";

const router = Router();

// POST /api/v1/payments/:id/simulate - Development only
router.post("/:id/simulate", async (req, res) => {
  const { id } = req.params;
  const { status, reason } = req.body;

  if (!status || !["succeeded", "failed"].includes(status)) {
    return res.status(400).json({ error: { code: "invalid_request", message: "status must be 'succeeded' or 'failed'" } });
  }

  const paymentResult = await pool.query("SELECT * FROM payments WHERE id = $1", [id]);
  if (paymentResult.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Payment not found." } });
  }

  const payment = paymentResult.rows[0];

  if (payment.status !== "pending") {
    return res.status(409).json({ error: { code: "payment_not_pending", message: `This payment is ${payment.status} and cannot be updated.` } });
  }

  const now = nowIso();
  await pool.query(
    "UPDATE payments SET status = $1, completed_at = $2, failure_reason = $3 WHERE id = $4",
    [status, status === "succeeded" ? now : null, status === "failed" ? reason : null, id]
  );

  // If payment succeeded, confirm the booking
  if (status === "succeeded") {
    await pool.query(
      "UPDATE bookings SET status = 'confirmed', confirmed_at = $1, updated_at = $1 WHERE id = $2",
      [now, payment.booking_id]
    );
  }

  return res.json({
    id,
    bookingReference: payment.booking_id,
    provider: payment.provider,
    status,
    amountCents: payment.amount_cents,
    currency: payment.currency,
    phone: payment.phone,
    providerRef: payment.provider_ref,
    failureReason: status === "failed" ? reason : null,
    createdAt: payment.created_at,
    completedAt: now,
  });
});

export default router;
