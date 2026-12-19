import { describe, expect, it } from "vitest";
import { buildBusReservationMessage } from "./whatsapp";
import type { BookingDetail } from "@/types/api";

const booking = {
  id: "b1",
  reference: "BP-ABC123DEF4",
  productType: "bus",
  status: "pending",
  currency: "KES",
  totalCents: 700000,
  contact: { name: "Mwangi", phone: "0728724296", email: null },
  // Legacy notes may contain an ID/passport number. It must never enter the message.
  notes: "ID/Passport: 53168839\nWindow seat please",
  createdAt: "",
  updatedAt: "",
  expiresAt: null,
  confirmedAt: null,
  cancelledAt: null,
  payments: [],
  bus: {
    travelDate: "2026-12-19",
    departureAt: "2026-12-19T12:00:00.000Z",
    arrivalAt: "2026-12-20T08:00:00.000Z",
    operatorName: "Buupass",
    route: { from: "Nairobi", to: "Kampala" },
    busClass: "Executive",
    seats: [
      { seatNumber: 12, passengerName: "Mwangi", passengerPhone: null, priceCents: 350000 },
      { seatNumber: 11, passengerName: "Mwangi", passengerPhone: null, priceCents: 350000 },
    ],
  },
} as unknown as BookingDetail;

describe("bus reservation WhatsApp message", () => {
  it("includes the booking details in the agreed format", () => {
    expect(buildBusReservationMessage(booking)).toBe(
      [
        "Good day, Buupass Bus Service.",
        "",
        "I would like to make a seat reservation. Please find my booking details below:",
        "",
        "Route: Nairobi to Kampala",
        "Departure: 3:00 PM",
        "Date: Saturday, 19 December 2026",
        "Seat(s): 11, 12 (2 seats)",
        "Passenger: Mwangi",
        "Phone: 0728724296",
        "Booking reference: BP-ABC123DEF4",
        "Amount Due: KES 7,000",
        "",
        "Kindly confirm availability and share payment instructions.",
        "",
        "Thank you.",
      ].join("\n"),
    );
  });

  it("handles a single seat and multiple passengers", () => {
    const multiplePassengers = {
      ...booking,
      bus: {
        ...booking.bus!,
        seats: [
          { seatNumber: 5, passengerName: "Jane", passengerPhone: null, priceCents: 1 },
          { seatNumber: 6, passengerName: "John", passengerPhone: null, priceCents: 1 },
        ],
      },
    } as BookingDetail;

    const message = buildBusReservationMessage(multiplePassengers);
    expect(message).toContain("Seat(s): 5, 6 (2 seats)");
    expect(message).toContain("Passenger: Jane, John");
  });

  it("never includes ID/passport details from legacy booking notes", () => {
    const message = buildBusReservationMessage(booking);
    expect(message).not.toContain("ID/Passport");
    expect(message).not.toContain("53168839");
    expect(message).not.toContain("Window seat please");
  });
});