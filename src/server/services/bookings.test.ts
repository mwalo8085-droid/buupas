import { beforeEach, describe, expect, it, vi } from "vitest";

// These are fast unit tests with the database layer mocked. The real database functions are async
// (they return Promises), so every mock resolves a Promise. Behaviour against a real Postgres engine
// (migrations, seed, races, SQL) is covered by `src/server/integration.test.ts`.
vi.mock("../db", () => ({
  all: vi.fn(async () => []),
  one: vi.fn(async () => undefined),
  run: vi.fn(async () => ({ changes: 1 })),
  transaction: vi.fn(async (fn: () => Promise<unknown>) => fn()),
  isUniqueViolation: vi.fn(() => false),
  nowIso: () => "2026-12-15T00:00:00.000Z",
  isoFromNow: (ms: number) => new Date(Date.now() + ms).toISOString(),
  newId: () => `test-id-${Math.random().toString(36).slice(2)}`,
}));

import {
  createBusBooking,
  createHotelBooking,
  getBooking,
  cancelBooking,
  BUS_HOLD_MS,
  HOTEL_HOLD_MS,
} from "./bookings";
import { all, one, run } from "../db";
import { addDays, todayInNairobi } from "../time";

const mockAll = vi.mocked(all);
const mockOne = vi.mocked(one);
const mockRun = vi.mocked(run);

// Dates are relative to "today" so these tests keep passing as the calendar moves on.
const travelDate = addDays(todayInNairobi(), 5);
const checkIn = addDays(todayInNairobi(), 5);
const checkOut = addDays(todayInNairobi(), 8);

const scheduleRow = {
  id: "sch_1",
  route_id: "rt_1",
  operator_id: "op_1",
  depart_time: "09:00",
  duration_min: 480,
  price_cents: 150000,
  currency: "KES",
  bus_class: "Economy",
  total_seats: 44,
  amenities: '["wifi","ac"]',
  operator_name: "Modern Coast",
  operator_rating: 4.5,
  operator_logo_url: null,
  distance_km: 485,
  origin_id: "nairobi",
  origin_name: "Nairobi",
  destination_id: "mombasa",
  destination_name: "Mombasa",
  booked_seats: 0,
};

const roomTypeRow = {
  id: "rm_1",
  hotel_id: "htl_1",
  name: "Standard Double",
  description: "A standard room",
  price_per_night_cents: 950000,
  currency: "KES",
  max_adults: 2,
  max_children: 1,
  total_rooms: 24,
  image: "/hotels/test.jpg",
};

const bookingRow = {
  id: "b_1",
  reference: "BP-A1B2C3D4E5",
  user_id: null,
  product_type: "bus",
  status: "pending",
  currency: "KES",
  total_cents: 150000,
  contact_name: "Jane Doe",
  contact_phone: "+254700123457",
  contact_email: null,
  notes: null,
  expires_at: null,
  confirmed_at: null,
  cancelled_at: null,
  created_at: "2026-12-15T00:00:00.000Z",
  updated_at: "2026-12-15T00:00:00.000Z",
};

const hotelBookingRow = {
  ...bookingRow,
  reference: "BP-DEADBEEF12",
  product_type: "hotel",
  total_cents: 950000 * 3 * 1,
};

function resetMocks() {
  mockAll.mockReset();
  mockOne.mockReset();
  mockRun.mockReset();
  mockAll.mockResolvedValue([]);
  mockRun.mockResolvedValue({ changes: 1 });
  mockOne.mockResolvedValue(undefined);
}

beforeEach(() => {
  resetMocks();
});

describe("createBusBooking", () => {
  it("creates a guest bus booking successfully", async () => {
    mockOne
      .mockResolvedValueOnce(scheduleRow) // getSchedule
      .mockResolvedValueOnce(undefined) // reference check (not found)
      .mockResolvedValueOnce(bookingRow); // getBookingRow
    mockAll.mockResolvedValue([]);

    const booking = await createBusBooking(null, {
      scheduleId: "sch_1",
      travelDate,
      seats: [{ seatNumber: 1, passengerName: "John Doe", passengerPhone: "+254700123456" }],
      contact: { name: "John Doe", phone: "+254700123456", email: "john@example.com" },
      notes: "Window seat please",
    });

    expect(booking.reference).toMatch(/^BP-[0-9A-F]{10}$/);
    expect(booking.productType).toBe("bus");
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(150000);
  });

  it("throws when the schedule does not exist", async () => {
    mockOne.mockResolvedValue(undefined);

    await expect(
      createBusBooking(null, {
        scheduleId: "nonexistent",
        travelDate,
        seats: [{ seatNumber: 1, passengerName: "John Doe" }],
        contact: { name: "John Doe", phone: "+254700123456" },
      }),
    ).rejects.toThrow(/That bus trip does not exist/);
  });

  it("rejects past travel dates", async () => {
    await expect(
      createBusBooking(null, {
        scheduleId: "sch_1",
        travelDate: "2020-01-01",
        seats: [{ seatNumber: 1, passengerName: "John Doe" }],
        contact: { name: "John Doe", phone: "+254700123456" },
      }),
    ).rejects.toThrow(/cannot be in the past/);
  });

  it("holds expire after BUS_HOLD_MS", () => {
    expect(BUS_HOLD_MS).toBe(15 * 60 * 1000);
  });
});

describe("createHotelBooking", () => {
  it("creates a guest hotel booking successfully", async () => {
    // The mocked `one()` answers in the same order createHotelBooking asks its questions.
    mockOne
      .mockResolvedValueOnce(roomTypeRow) // getRoomType
      .mockResolvedValueOnce(roomTypeRow) // availability check -> room type
      .mockResolvedValueOnce(undefined) // availability check -> rooms already booked (0)
      .mockResolvedValueOnce(undefined) // generateReference -> reference is unused
      .mockResolvedValueOnce(undefined) // transaction: row lock on the room type (FOR UPDATE)
      .mockResolvedValueOnce(roomTypeRow) // transaction: availability re-check -> room type
      .mockResolvedValueOnce(undefined) // transaction: availability re-check -> rooms booked (0)
      .mockResolvedValueOnce(hotelBookingRow); // getBookingRow
    mockAll.mockResolvedValue([]);

    const booking = await createHotelBooking(null, {
      roomTypeId: "rm_1",
      checkIn,
      checkOut,
      rooms: 1,
      adults: 2,
      children: 0,
      contact: { name: "Jane Doe", phone: "+254700123457" },
    });

    expect(booking.reference).toMatch(/^BP-[0-9A-F]{10}$/);
    expect(booking.productType).toBe("hotel");
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(950000 * 3 * 1);
  });

  it("throws when the room type does not exist", async () => {
    mockOne.mockResolvedValue(undefined);

    await expect(
      createHotelBooking(null, {
        roomTypeId: "nonexistent",
        checkIn,
        checkOut,
        rooms: 1,
        adults: 2,
        contact: { name: "John Doe", phone: "+254700123456" },
      }),
    ).rejects.toThrow(/That room type does not exist/);
  });

  it("rejects past check-in dates", async () => {
    await expect(
      createHotelBooking(null, {
        roomTypeId: "rm_1",
        checkIn: "2020-01-01",
        checkOut: "2020-01-02",
        rooms: 1,
        adults: 2,
        contact: { name: "John Doe", phone: "+254700123456" },
      }),
    ).rejects.toThrow(/cannot be in the past/);
  });

  it("holds expire after HOTEL_HOLD_MS", () => {
    expect(HOTEL_HOLD_MS).toBe(20 * 60 * 1000);
  });
});

describe("getBooking", () => {
  it("throws notFound for nonexistent reference", async () => {
    mockOne.mockResolvedValue(undefined);
    await expect(getBooking("BP-NONEXISTENT", null)).rejects.toThrow(/not found/i);
  });
});

describe("cancelBooking", () => {
  it("throws notFound for nonexistent reference", async () => {
    mockOne.mockResolvedValue(undefined);
    await expect(cancelBooking("BP-NONEXISTENT")).rejects.toThrow(/not found/i);
  });
});
