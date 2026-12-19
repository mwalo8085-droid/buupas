import { describe, expect, it } from "vitest";
import { buildBusReservationMessage, idPassportFromNotes, withIdPassport } from "./whatsapp";
import type { BookingDetail } from "@/types/api";

const booking = {
  id: "b1",
  reference: "BP-ABC123DEF4",
  productType: "bus",
  status: "pending",
  currency: "KES",
  totalCents: 700000,
  contact: { name: "Mwangi", phone: "0728724296", email: null },
  notes: "ID/Passport: 53168839\nWindow seat please",
  createdAt: "",
  updatedAt: "",
  expiresAt: null,
  confirmedAt: null,
  cancelledAt: null,
  payments: [],
  bus: {
    travelDate: "2026-12-19",
    departureAt: "2026-12-19T12:00:00.000Z", // 3:00 PM in Nairobi (UTC+3)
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
  it("matches the agreed format", () => {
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
        "ID/Passport: 53168839",
        "Booking reference: BP-ABC123DEF4",
        "Amount Due: KES 7,000",
        "",
        "Kindly confirm availability and share payment instructions.",
        "",
        "Thank you.",
      ].join("\n"),
    );
  });

  it("handles one seat, several passengers and no ID", () => {
    const single = {
      ...booking,
      notes: null,
      bus: {
        ...booking.bus!,
        seats: [
          { seatNumber: 5, passengerName: "Jane", passengerPhone: null, priceCents: 1 },
          { seatNumber: 6, passengerName: "John", passengerPhone: null, priceCents: 1 },
        ].slice(0, 1),
      },
    } as BookingDetail;
    const message = buildBusReservationMessage(single);
    expect(message).toContain("Seat(s): 5 (1 seat)");
    expect(message).not.toContain("ID/Passport");
  });

  it("stores and reads the ID/Passport from the booking notes", () => {
    expect(withIdPassport(" 123 ", "hello")).toBe("ID/Passport: 123\nhello");
    expect(withIdPassport("", "")).toBeUndefined();
    expect(idPassportFromNotes("ID/Passport: A1234567")).toBe("A1234567");
    expect(idPassportFromNotes(null)).toBeNull();
  });
});
