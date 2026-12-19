/**
 * Guest bookings are opened with a secret token that the server returns once, when the
 * booking is created. We keep it in two places so a customer never has to sign in:
 *  1. in the booking link itself (`/bookings/BP-XXXX?t=<token>`), so the link works when
 *     it is opened from WhatsApp, another browser or another phone;
 *  2. in this browser's localStorage, so a plain `/bookings/BP-XXXX` visit still works.
 */
const PREFIX = "buupass:booking-token:";

export function saveBookingToken(reference: string, token: string): void {
  try {
    window.localStorage.setItem(PREFIX + reference, token);
  } catch {
    // Storage can be blocked (private mode, full quota). The link still carries the token.
  }
}

export function readBookingToken(reference: string): string | undefined {
  try {
    return window.localStorage.getItem(PREFIX + reference) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Link to a booking that works without signing in. */
export function bookingHref(reference: string, accessToken?: string | null): string {
  const base = `/bookings/${encodeURIComponent(reference)}`;
  return accessToken ? `${base}?t=${encodeURIComponent(accessToken)}` : base;
}
