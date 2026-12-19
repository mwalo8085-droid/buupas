import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth";
import { api, json, badRequest, conflict, notFound } from "@/server/http";
import { requiredEnum } from "@/server/validate";
import { run, one, nowIso } from "@/server/db";
import { confirmAdminBooking } from "@/server/services/bookings";

export const dynamic = "force-dynamic";

export const POST = api(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    // Marking a payment as paid confirms the booking, so only administrators may do it.
    const session = await requireAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const status = requiredEnum(body, "status", ["succeeded", "failed"]);
    const reason = body.reason ?? null;

    const payment = await one<{
      id: string;
      booking_id: string;
      status: string;
      amount_cents: number;
      currency: string;
      phone: string | null;
      created_at: string;
    }>(
      "SELECT id, booking_id, status, amount_cents, currency, phone, created_at FROM payments WHERE id = ?",
      id,
    );
    if (!payment) throw notFound("Payment not found.");
    if (payment.status !== "pending") {
      throw conflict(
        "payment_not_pending",
        `This payment is ${payment.status} and cannot be updated.`,
      );
    }
    const booking = await one<{ reference: string }>(
      "SELECT reference FROM bookings WHERE id = ?",
      payment.booking_id,
    );
    if (!booking) throw notFound("Booking not found.");

    const now = nowIso();
    await run(
      "UPDATE payments SET status = ?, completed_at = ?, failure_reason = ? WHERE id = ?",
      status,
      status === "succeeded" ? now : null,
      status === "failed" ? reason : null,
      id,
    );

    // If payment succeeded, confirm the booking
    if (status === "succeeded") {
      await confirmAdminBooking(booking.reference, session.user.id);
    }

    return json({
      id,
      bookingReference: booking.reference,
      provider: "whatsapp",
      status,
      amountCents: payment.amount_cents,
      currency: payment.currency,
      phone: payment.phone,
      providerRef: null,
      failureReason: status === "failed" ? reason : null,
      createdAt: payment.created_at,
      completedAt: now,
    });
  },
);
