import { Router } from "express";
import { pool, nowIso, transaction } from "../db";
import type { PoolClient } from "pg";
import { sendBookingConfirmation } from "../services/notifications";

const router: Router = Router();

// POST /api/v1/payments/:id/simulate - Development only
router.post("/:id/simulate", async (req, res) => {
  const { id } = req.params;
  const { status, reason } = req.body;

  if (!status || !["succeeded", "failed"].includes(status)) {
    return res.status(400).json({ error: { code: "invalid_request", message: "status must be 'succeeded' or 'failed'" } });
  }

  try {
    const result = await transaction(async (client: PoolClient) => {
      const paymentResult = await client.query("SELECT * FROM payments WHERE id = $1", [id]);
      if (paymentResult.rows.length === 0) {
        throw new ApiErr(404, "not_found", "Payment not found.");
      }
      const payment = paymentResult.rows[0];

      if (payment.status !== "pending") {
        throw new ApiErr(409, "payment_not_pending", `This payment is ${payment.status} and cannot be updated.`);
      }

      const now = nowIso();

      await client.query(
        "UPDATE payments SET status = $1, completed_at = $2, failure_reason = $3 WHERE id = $4",
        [status, status === "succeeded" ? now : null, status === "failed" ? reason ?? null : null, id],
      );

      // If payment succeeded, confirm the booking. If it failed, release the
      // held seats so inventory is not stranded. All within one transaction.
      if (status === "succeeded") {
        await client.query(
          "UPDATE bookings SET status = 'confirmed', confirmed_at = $1, updated_at = $1 WHERE id = $2 AND status = 'pending'",
          [now, payment.booking_id],
        );
      } else {
        // Failed payment: release the seats held by this booking.
        await client.query("DELETE FROM booking_seats WHERE booking_id = $1", [payment.booking_id]);
      }

      return { payment, bookingId: payment.booking_id, status };
    });

    // Best-effort booking confirmation notification (never blocks the response).
    if (result.status === "succeeded") {
      try {
        const bookingResult = await pool.query(
          "SELECT reference, total_cents, currency, contact_name, contact_phone FROM bookings WHERE id = $1",
          [result.bookingId],
        );
        if (bookingResult.rows.length > 0) {
          await sendBookingConfirmation({
            reference: bookingResult.rows[0].reference,
            totalCents: Number(bookingResult.rows[0].total_cents),
            currency: bookingResult.rows[0].currency,
            contactName: bookingResult.rows[0].contact_name ?? null,
            contactPhone: bookingResult.rows[0].contact_phone ?? null,
          });
        }
      } catch {
        // Notification failures are intentionally non-fatal.
      }
    }

    return res.json({
      id,
      bookingReference: result.payment.booking_id,
      provider: result.payment.provider,
      status: result.status,
      amountCents: result.payment.amount_cents,
      currency: result.payment.currency,
      phone: result.payment.phone,
      providerRef: result.payment.provider_ref,
      failureReason: result.status === "failed" ? reason : null,
      createdAt: result.payment.created_at,
      completedAt: nowIso(),
    });
  } catch (error) {
    if (error instanceof ApiErr) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    console.error("Error simulating payment:", error);
    return res.status(500).json({ error: { code: "internal_error", message: "Could not process payment simulation." } });
  }
});

class ApiErr extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiErr";
    this.status = status;
    this.code = code;
  }
}

export default router;
