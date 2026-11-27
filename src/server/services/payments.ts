import { randomBytes, timingSafeEqual } from "node:crypto";
import { newId, nowIso, one, run, transaction } from "../db";
import { ApiError, conflict, notFound, unauthorized } from "../http";
import { normalizePhone } from "../auth";
import { optionalString, requiredEnum, requiredString } from "../validate";
import type { BookingRow } from "./bookings";
import { expireStaleBookings } from "./maintenance";

export const PROVIDERS = ["mpesa", "airtel", "card"] as const;
export type Provider = (typeof PROVIDERS)[number];

type PaymentRow = {
  id: string;
  booking_id: string;
  booking_reference: string;
  user_id: string;
  provider: Provider;
  status: "pending" | "succeeded" | "failed" | "refunded";
  amount_cents: number;
  currency: string;
  phone: string | null;
  provider_ref: string | null;
  failure_reason: string | null;
  created_at: string;
  completed_at: string | null;
};

const PAYMENT_SELECT = `
  SELECT p.id, p.booking_id, p.provider, p.status, p.amount_cents, p.currency, p.phone,
         p.provider_ref, p.failure_reason, p.created_at, p.completed_at,
         b.reference AS booking_reference, b.user_id
  FROM payments p
  JOIN bookings b ON b.id = p.booking_id
`;

function serializePayment(payment: PaymentRow) {
  return {
    id: payment.id,
    bookingReference: payment.booking_reference,
    provider: payment.provider,
    status: payment.status,
    amountCents: payment.amount_cents,
    currency: payment.currency,
    phone: payment.phone,
    providerRef: payment.provider_ref,
    failureReason: payment.failure_reason,
    createdAt: payment.created_at,
    completedAt: payment.completed_at,
  };
}

function instructionsFor(provider: Provider, phone: string | null): string {
  if (provider === "card") {
    return "A card payment session was created. Complete the payment with the card provider; the sandbox confirms it through the payment callback.";
  }
  const label = provider === "mpesa" ? "M-PESA" : "Airtel Money";
  return `A ${label} payment request was sent to ${phone}. Approve it with your PIN. This sandbox request is confirmed through the payment callback.`;
}

export function initiatePayment(userId: string, body: Record<string, unknown>) {
  const reference = requiredString(body, "bookingReference", { max: 40 }).toUpperCase();
  const provider = requiredEnum(body, "provider", PROVIDERS);
  const phoneInput = optionalString(body, "phone", { max: 30 });

  expireStaleBookings();

  const booking = one<BookingRow>("SELECT * FROM bookings WHERE reference = ?", reference);
  if (!booking || booking.user_id !== userId) throw notFound("Booking not found.");
  if (booking.status !== "pending") {
    throw conflict("booking_not_payable", `This booking is ${booking.status} and cannot be paid for.`);
  }
  if (booking.expires_at && new Date(booking.expires_at).getTime() <= Date.now()) {
    throw conflict("booking_expired", "This booking has expired. Create a new booking to continue.");
  }

  const phone =
    provider === "card"
      ? phoneInput
        ? normalizePhone(phoneInput)
        : null
      : normalizePhone(phoneInput ?? booking.contact_phone);

  const now = nowIso();
  const paymentId = newId();
  const providerRef = `SIM-${provider.toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;

  transaction(() => {
    run(
      "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending'",
      "Superseded by a new payment attempt.",
      now,
      booking.id,
    );
    run(
      `INSERT INTO payments
         (id, booking_id, provider, status, amount_cents, currency, phone, provider_ref, failure_reason, created_at, completed_at)
       VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, NULL, ?, NULL)`,
      paymentId,
      booking.id,
      provider,
      booking.total_cents,
      booking.currency,
      phone,
      providerRef,
      now,
    );
  });

  const payment = one<PaymentRow>(`${PAYMENT_SELECT} WHERE p.id = ?`, paymentId);
  if (!payment) throw new Error("Failed to create payment");

  return {
    payment: serializePayment(payment),
    instructions: instructionsFor(provider, phone),
  };
}

export function getPayment(userId: string, paymentId: string) {
  const payment = one<PaymentRow>(`${PAYMENT_SELECT} WHERE p.id = ?`, paymentId);
  if (!payment || payment.user_id !== userId) throw notFound("Payment not found.");
  return serializePayment(payment);
}

function finalize(
  paymentId: string,
  outcome: "succeeded" | "failed",
  options: { providerRef?: string | null; reason?: string | null },
): PaymentRow {
  expireStaleBookings();
  const payment = one<PaymentRow>(`${PAYMENT_SELECT} WHERE p.id = ?`, paymentId);
  if (!payment) throw notFound("Payment not found.");
  if (payment.status !== "pending") return payment;

  const booking = one<BookingRow>("SELECT * FROM bookings WHERE id = ?", payment.booking_id);
  if (!booking) throw notFound("Booking not found.");

  const now = nowIso();

  if (outcome === "failed") {
    run(
      "UPDATE payments SET status = 'failed', failure_reason = ?, provider_ref = COALESCE(?, provider_ref), completed_at = ? WHERE id = ?",
      options.reason ?? "Payment was not completed.",
      options.providerRef ?? null,
      now,
      payment.id,
    );
  } else if (booking.status !== "pending") {
    run(
      "UPDATE payments SET status = 'failed', failure_reason = ?, provider_ref = COALESCE(?, provider_ref), completed_at = ? WHERE id = ?",
      `Booking is ${booking.status} and can no longer be confirmed.`,
      options.providerRef ?? null,
      now,
      payment.id,
    );
  } else {
    transaction(() => {
      run(
        "UPDATE payments SET status = 'succeeded', provider_ref = COALESCE(?, provider_ref), failure_reason = NULL, completed_at = ? WHERE id = ?",
        options.providerRef ?? null,
        now,
        payment.id,
      );
      run(
        "UPDATE bookings SET status = 'confirmed', confirmed_at = ?, expires_at = NULL, updated_at = ? WHERE id = ?",
        now,
        now,
        booking.id,
      );
      run(
        "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE booking_id = ? AND status = 'pending' AND id <> ?",
        "Superseded by a successful payment.",
        now,
        booking.id,
        payment.id,
      );
    });
  }

  const updated = one<PaymentRow>(`${PAYMENT_SELECT} WHERE p.id = ?`, payment.id);
  if (!updated) throw new Error("Failed to update payment");
  return updated;
}

export function handleCallback(body: Record<string, unknown>) {
  const paymentId = requiredString(body, "paymentId", { max: 100 });
  const status = requiredEnum(body, "status", ["succeeded", "failed"] as const);
  const providerRef = optionalString(body, "providerRef", { max: 100 });
  const reason = optionalString(body, "reason", { max: 300 });

  return serializePayment(finalize(paymentId, status, { providerRef, reason }));
}

export function simulatePayment(userId: string, paymentId: string, body: Record<string, unknown>) {
  const status = requiredEnum(body, "status", ["succeeded", "failed"] as const);
  const reason = optionalString(body, "reason", { max: 300 });

  const existing = one<PaymentRow>(`${PAYMENT_SELECT} WHERE p.id = ?`, paymentId);
  if (!existing || existing.user_id !== userId) throw notFound("Payment not found.");

  return serializePayment(
    finalize(paymentId, status, {
      reason: reason ?? (status === "failed" ? "Simulated payment failure." : null),
    }),
  );
}

/** Verifies the shared secret presented by the payment provider. */
export function assertWebhookSecret(provided: string | null): void {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new ApiError(503, "webhook_not_configured", "PAYMENT_WEBHOOK_SECRET must be set in production.");
    }
    console.warn("[payments] PAYMENT_WEBHOOK_SECRET is not set; accepting sandbox callback.");
    return;
  }
  if (!provided) throw unauthorized("Missing payment webhook signature.");

  const expected = Buffer.from(secret);
  const actual = Buffer.from(provided);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw unauthorized("Invalid payment webhook signature.");
  }
}
