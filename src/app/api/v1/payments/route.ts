import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, created, readJson, json, notFound, conflict, badRequest } from "@/server/http";
import { requiredString, requiredEnum, optionalString } from "@/server/validate";
import { getBookingRow } from "@/server/services/bookings";
import { all, run, nowIso, newId } from "@/server/db";

export const dynamic = "force-dynamic";

export const POST = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  const body = await readJson(request);

  const bookingReference = requiredString(body, "bookingReference", { max: 100 });
  const provider = requiredEnum(body, "provider", ["whatsapp"]);
  const phone = optionalString(body, "phone", { max: 30 });

  // Find the booking
  const booking = await getBookingRow(bookingReference);
  if (!booking) throw notFound("Booking not found.");

  // Only allow payment for pending bookings
  if (booking.status !== "pending") {
    throw conflict("booking_not_payable", `This booking is ${booking.status} and cannot be paid.`);
  }

  // Check if a pending payment already exists for this booking (idempotency)
  const existing = await all<{ id: string }>(
    "SELECT id FROM payments WHERE booking_id = ? AND status = 'pending'",
    booking.id,
  );
  if (existing.length > 0) {
    throw conflict("payment_pending", "A payment is already pending for this booking.");
  }

  const paymentId = newId();
  const now = nowIso();

  await run(
    `INSERT INTO payments
       (id, booking_id, provider, status, amount_cents, currency, phone, provider_ref, failure_reason, created_at, completed_at)
     VALUES (?, ?, ?, 'whatsapp', ?, ?, ?, NULL, NULL, ?, NULL)`,
    paymentId,
    booking.id,
    booking.total_cents,
    booking.currency,
    phone ?? null,
    now,
  );

  return created({
    payment: {
      id: paymentId,
      bookingReference,
      provider: "whatsapp",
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

export const GET = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  const { searchParams } = new URL(request.url);
  const bookingReference = searchParams.get("bookingReference");

  if (!bookingReference) {
    throw badRequest('"bookingReference" is required.');
  }

  const booking = await getBookingRow(bookingReference);
  if (!booking) throw notFound("Booking not found.");

  const payments = await all<{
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
    "SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC",
    booking.id,
  );

  return json({
    bookings: payments.map((payment) => ({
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
