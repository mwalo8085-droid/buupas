/**
 * Booking confirmation notifications.
 *
 * Uses the project's existing WhatsApp contact number (NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER)
 * as the notification channel. A real WhatsApp Business API / SMS provider integration
 * is required for actual delivery in production; this module provides the integration
 * point and degrades gracefully (a notification failure never fails a booking
 * confirmation).
 *
 * Required environment variable (documented, no value here):
 *   NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER
 */

import { pool } from "../db";

export type BookingForNotification = {
  reference: string;
  totalCents: number;
  currency: string;
  contactName: string | null;
  contactPhone: string | null;
  travelDate?: string | null;
  operatorName?: string | null;
  from?: string | null;
  to?: string | null;
  departureAt?: string | null;
  arrivalAt?: string | null;
};

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER
  ? String(process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER).replace(/[^+\d]/g, "")
  : null;

/** Build the customer-visible confirmation message. */
export function confirmationMessage(booking: BookingForNotification): string {
  const name = booking.contactName ? `Hello ${booking.contactName},` : "Hello,";
  const amount = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: booking.currency || "KES",
  }).format(booking.totalCents / 100);
  const route = booking.from && booking.to ? `${booking.from} → ${booking.to}` : "";
  const when = booking.travelDate ? ` on ${booking.travelDate}` : "";
  const operator = booking.operatorName ? ` (${booking.operatorName})` : "";
  return (
    `${name} Your BuuPass booking ${booking.reference} is confirmed.${operator}\n` +
    `Route: ${route}${when}\n` +
    `Amount paid: ${amount}.\n` +
    `Keep this reference: ${booking.reference}\n` +
    "Thank you for traveling with BuuPass!"
  );
}

/** WhatsApp deep-link for the customer to message the payment contact. */
export function whatsappLink(booking: BookingForNotification): string | null {
  if (!WHATSAPP_NUMBER) return null;
  const phone = WHATSAPP_NUMBER;
  const message = encodeURIComponent(
    `Hello, I'd like to confirm payment for my booking ${booking.reference}. Amount: ${new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: booking.currency || "KES",
    }).format(booking.totalCents / 100)}`,
  );
  return `https://wa.me/${phone}?text=${message}`;
}

/**
 * Send a booking confirmation notification.
 *
 * Attempts delivery via the configured WhatsApp number. Any delivery error is
 * caught and logged (without personal data) so the confirmation flow is never
 * blocked by a notification failure.
 */
export async function sendBookingConfirmation(booking: BookingForNotification): Promise<void> {
  if (!WHATSAPP_NUMBER) {
    console.warn(
      "Notification skipped: NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER is not configured.",
    );
    return;
  }

  try {
    // Integration point: replace with a real WhatsApp Business API / SMS provider call.
    // The wa.me deep-link is provided to the client for user-initiated messaging.
    const link = whatsappLink(booking);
    if (!link) return;

    // Record that a confirmation notification was attempted for this booking.
    const existing = await pool.query(
      "SELECT id FROM system_settings WHERE key = $1",
      ["last_notification_reference"],
    );
    if (existing.rows.length > 0) {
      await pool.query(
        "UPDATE system_settings SET value = $1, updated_at = $2 WHERE key = $3",
        [booking.reference, new Date().toISOString(), "last_notification_reference"],
      );
    } else {
      await pool.query(
        "INSERT INTO system_settings (key, value, updated_at) VALUES ($1, $2, $3)",
        ["last_notification_reference", booking.reference, new Date().toISOString()],
      );
    }
  } catch (error) {
    // Never fail a booking confirmation because of a notification error.
    console.error(
      "Notification delivery failed:",
      error instanceof Error ? error.message : String(error),
    );
  }
}
