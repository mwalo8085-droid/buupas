import { formatMoney } from "@/lib/format";
import type { BookingDetail, BookingSeat } from "@/types/api";

const NAIROBI = "Africa/Nairobi";

/** "Saturday, 19 December 2026" for a calendar date, independent of the viewer's timezone. */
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

/** "3:00 PM" in Nairobi time. */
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

type ReservationTrip = {
  route: { from: string; to: string };
  departureAt: string;
  travelDate: string;
  seats: BookingSeat[];
  /** Extra lines shown after the route (for example the train and its class). */
  extraLines?: string[];
};

function buildReservationMessage(service: string, booking: BookingDetail, trip: ReservationTrip | null): string {
  const seats = [...(trip?.seats ?? [])].sort((a, b) => a.seatNumber - b.seatNumber);
  const seatNumbers = seats.map((seat) => seat.seatNumber).join(", ");
  const passengers = [...new Set(
    seats.map((seat) => seat.passengerName.trim()).filter(Boolean),
  )].join(", ");

  const details = [
    trip ? `Route: ${trip.route.from} to ${trip.route.to}` : null,
    ...(trip?.extraLines ?? []),
    trip ? `Departure: ${clockTime(trip.departureAt)}` : null,
    trip ? `Date: ${longDate(trip.travelDate)}` : null,
    seats.length
      ? `Seat(s): ${seatNumbers} (${seats.length} ${seats.length === 1 ? "seat" : "seats"})`
      : null,
    `Passenger: ${passengers || booking.contact.name}`,
    `Phone: ${booking.contact.phone}`,
    `Booking reference: ${booking.reference}`,
    `Amount Due: ${formatMoney(booking.totalCents, booking.currency)}`,
  ].filter((line): line is string => Boolean(line));

  return [
    `Good day, ${service}.`,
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

/** Builds the customer-facing WhatsApp reservation message for a bus booking. */
export function buildBusReservationMessage(booking: BookingDetail): string {
  return buildReservationMessage("Buupass Bus Service", booking, booking.bus ?? null);
}

/** Builds the customer-facing WhatsApp reservation message for a train booking. */
export function buildTrainReservationMessage(booking: BookingDetail): string {
  const train = booking.train;
  const trainLabel = train
    ? [train.trainName, train.trainNumber ? `(${train.trainNumber})` : null].filter(Boolean).join(" ")
    : "";
  return buildReservationMessage(
    "Buupass Train Service",
    booking,
    train
      ? {
          ...train,
          extraLines: [
            trainLabel ? `Train: ${trainLabel}` : null,
            train.trainClass ? `Class: ${train.trainClass}` : null,
          ].filter((line): line is string => Boolean(line)),
        }
      : null,
  );
}
