import { describe, expect, it } from "vitest";
import { buildBusReservationMessage, buildTrainReservationMessage } from "./whatsapp";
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
describe("train reservation WhatsApp message", () => {
  const trainBooking = {
    ...booking,
    reference: "BP-TRAIN12345",
    productType: "train",
    totalCents: 300000,
    bus: undefined,
    train: {
      travelDate: "2026-12-19",
      departureAt: "2026-12-19T05:00:00.000Z",
      arrivalAt: "2026-12-19T13:00:00.000Z",
      operatorName: "Madaraka Express",
      trainName: "Madaraka Express",
      trainNumber: "SCR001",
      route: { from: "Nairobi", to: "Mombasa" },
      trainClass: "economy",
      seats: [
        { seatNumber: 4, passengerName: "Jane", passengerPhone: null, priceCents: 150000 },
        { seatNumber: 3, passengerName: "John", passengerPhone: null, priceCents: 150000 },
      ],
    },
  } as unknown as BookingDetail;

  it("uses the same format as the bus message, addressed to the train service", () => {
    expect(buildTrainReservationMessage(trainBooking)).toBe(
      [
        "Good day, Buupass Train Service.",
        "",
        "I would like to make a seat reservation. Please find my booking details below:",
        "",
        "Route: Nairobi to Mombasa",
        "Train: Madaraka Express (SCR001)",
        "Class: economy",
        "Departure: 8:00 AM",
        "Date: Saturday, 19 December 2026",
        "Seat(s): 3, 4 (2 seats)",
        "Passenger: John, Jane",
        "Phone: 0728724296",
        "Booking reference: BP-TRAIN12345",
        "Amount Due: KES 3,000",
        "",
        "Kindly confirm availability and share payment instructions.",
        "",
        "Thank you.",
      ].join("\n"),
    );
  });

  it("never leaks notes", () => {
    expect(buildTrainReservationMessage(trainBooking)).not.toContain("53168839");
  });
});
