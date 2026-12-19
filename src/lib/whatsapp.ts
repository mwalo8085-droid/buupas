import { formatMoney } from "@/lib/format";
import type { BookingDetail } from "@/types/api";

const NAIROBI = "Africa/Nairobi";
const ID_LINE = /^ID\/Passport:\s*(.+)$/im;

/** The booking form stores the passenger's ID/passport as the first line of the booking notes. */
export function withIdPassport(idNumber: string, notes: string): string | undefined {
  const lines = [idNumber.trim() ? `ID/Passport: ${idNumber.trim()}` : "", notes.trim()].filter(Boolean);
  return lines.length ? lines.join("\n") : undefined;
}

export function idPassportFromNotes(notes: string | null | undefined): string | null {
  return notes?.match(ID_LINE)?.[1].trim() ?? null;
}

/** "Saturday, 19 December 2026" for a calendar date (YYYY-MM-DD), independent of the viewer's timezone. */
function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(new Date(Date.UTC(year, month - 1, day, 12)));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("weekday")}, ${part("day")} ${part("month")} ${part("year")}`;
}

/** "3:00 PM" in Nairobi time, with a normal space (some browsers insert a narrow no-break space). */
function clockTime(isoInstant: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: NAIROBI,
  }).formatToParts(new Date(isoInstant));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")} ${part("dayPeriod").toUpperCase()}`;
}

/** The message a customer sends on WhatsApp to reserve and pay for a bus booking. */
export function buildBusReservationMessage(booking: BookingDetail): string {
  const bus = booking.bus;
  const seats = [...(bus?.seats ?? [])].sort((a, b) => a.seatNumber - b.seatNumber);
  const seatNumbers = seats.map((seat) => seat.seatNumber).join(", ");
  const passengers = [...new Set(seats.map((seat) => seat.passengerName.trim()).filter(Boolean))].join(", ");
  const idNumber = idPassportFromNotes(booking.notes);

  const details = [
    bus ? `Route: ${bus.route.from} to ${bus.route.to}` : null,
    bus ? `Departure: ${clockTime(bus.departureAt)}` : null,
    bus ? `Date: ${longDate(bus.travelDate)}` : null,
    seats.length ? `Seat(s): ${seatNumbers} (${seats.length} ${seats.length === 1 ? "seat" : "seats"})` : null,
    `Passenger: ${passengers || booking.contact.name}`,
    `Phone: ${booking.contact.phone}`,
    idNumber ? `ID/Passport: ${idNumber}` : null,
    `Booking reference: ${booking.reference}`,
    `Amount Due: ${formatMoney(booking.totalCents, booking.currency)}`,
  ].filter((line): line is string => Boolean(line));

  return [
    "Good day, Buupass Bus Service.",
    "",
    "I would like to make a seat reservation. Please find my booking details below:",
    "",
    ...details,
    "",
    "Kindly confirm availability and share payment instructions.",
    "",
    "Thank you.",
  ].join("\n");
}
