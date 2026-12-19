import { createHash } from "node:crypto";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const mockExec = vi.fn();
const mockPrepare = vi.fn();

const mockDb = {
  exec: mockExec,
  prepare: mockPrepare,
};

const mockClientQuery = vi.fn().mockResolvedValue({ rows: [], rowCount: 0 });

vi.mock("../db-pg", () => ({
  getDb: vi.fn(() => mockDb),
  all: vi.fn(() => []),
  one: vi.fn(() => undefined),
  run: vi.fn(() => ({ changes: 1, lastInsertRowid: 1 })),
  sqliteToPostgres: vi.fn((sql: string) => sql),
  transaction: vi.fn(async (fn) => {
    const mockClient = { query: mockClientQuery };
    return fn(mockClient);
  }),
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
import { all, one, run } from "../db-pg";

const mockAll = all as any;
const mockOne = one as any;
const mockRun = run as any;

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
  confirmed_by: null,
  access_token_hash: null,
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
  mockAll.mockReturnValue([]);
  mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 1 });
  mockExec.mockReturnValue(undefined);
  mockOne.mockReturnValue(undefined);
  mockClientQuery.mockResolvedValue({ rows: [], rowCount: 0 });
}

beforeEach(() => {
  process.env.BUUPASS_DB_PATH = ":memory:";
  resetMocks();
});

afterEach(() => {
  delete process.env.BUUPASS_DB_PATH;
});

describe("createBusBooking", () => {
  it("creates a guest bus booking successfully", async () => {
    mockOne
      .mockReturnValueOnce(scheduleRow)  // getSchedule
      .mockReturnValueOnce(undefined)    // reference check (not found)
      .mockReturnValueOnce(bookingRow);  // getBookingRow
    mockAll.mockReturnValue([]);

    const booking = await createBusBooking(null, {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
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
    mockOne.mockReturnValue(undefined);

    await expect(
      createBusBooking(null, {
        scheduleId: "nonexistent",
        travelDate: "2026-12-20",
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
    ).rejects.toThrow(/must be today or a future date/);
  });

  it("holds expire after BUS_HOLD_MS", () => {
    expect(BUS_HOLD_MS).toBe(15 * 60 * 1000);
  });
});

describe("createHotelBooking", () => {
  it("creates a guest hotel booking successfully", async () => {
    mockOne
      .mockReturnValueOnce(roomTypeRow)   // getRoomType
      .mockReturnValueOnce(roomTypeRow)   // countAvailableRooms → getRoomType
      .mockReturnValueOnce(undefined)     // bookedRooms → booked = 0
      .mockReturnValueOnce(undefined)     // generateReference → reference check
      .mockReturnValueOnce(hotelBookingRow); // getBookingRow
    mockAll.mockReturnValue([]);

    const booking = await createHotelBooking(null, {
      roomTypeId: "rm_1",
      checkIn: "2026-12-20",
      checkOut: "2026-12-23",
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
    mockOne.mockReturnValue(undefined);

    await expect(
      createHotelBooking(null, {
        roomTypeId: "nonexistent",
        checkIn: "2026-12-20",
        checkOut: "2026-12-23",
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
  const testToken = "bpt_" + createHash("sha256").update("test-get-token").digest("hex");
  const testTokenHash = createHash("sha256").update(testToken).digest("hex");
  const routeBooking = { ...bookingRow, access_token_hash: testTokenHash };

  it("throws unauthorized when no access token for guest access", async () => {
    mockOne.mockReturnValueOnce(routeBooking);
    await expect(getBooking("BP-A1B2C3D4E5", null)).rejects.toThrow(/Access token is required/);
  });

  it("throws unauthorized when invalid access token for guest access", async () => {
    mockOne.mockReturnValueOnce(routeBooking);
    await expect(getBooking("BP-A1B2C3D4E5", null, "wrong-token")).rejects.toThrow(
      /Invalid access token/,
    );
  });

  it("throws notFound for nonexistent reference", async () => {
    mockOne.mockReturnValue(undefined);
    await expect(getBooking("BP-NONEXISTENT", null, testToken)).rejects.toThrow(/not found/i);
  });

  it("succeeds with valid access token for guest access", async () => {
    mockOne
      .mockReturnValueOnce(routeBooking) // getBookingRow
      .mockReturnValueOnce(routeBooking); // verifyAccessToken → getBookingRow
    mockAll.mockReturnValue([]);
    const result = await getBooking("BP-A1B2C3D4E5", null, testToken);
    expect(result.reference).toBe("BP-A1B2C3D4E5");
    expect(result.status).toBe("pending");
  });

  it("succeeds for authenticated owner", async () => {
    mockOne.mockReturnValueOnce({ ...bookingRow, user_id: "owner_1" });
    mockAll.mockReturnValue([]);
    const result = await getBooking("BP-A1B2C3D4E5", "owner_1");
    expect(result.reference).toBe("BP-A1B2C3D4E5");
  });

  it("rejects authenticated non-owner", async () => {
    mockOne.mockReturnValueOnce({ ...bookingRow, user_id: "owner_1" });
    await expect(getBooking("BP-A1B2C3D4E5", "user_2")).rejects.toThrow(/not found/i);
  });
});

describe("cancelBooking", () => {
  const testToken = "bpt_" + createHash("sha256").update("test-cancel-token").digest("hex");
  const testTokenHash = createHash("sha256").update(testToken).digest("hex");
  const routeBooking = { ...bookingRow, access_token_hash: testTokenHash };

  it("throws unauthorized when no access token for guest cancellation", async () => {
    mockOne.mockReturnValueOnce(routeBooking);
    await expect(cancelBooking("BP-A1B2C3D4E5", null)).rejects.toThrow(/Access token is required/);
  });

  it("throws unauthorized when invalid access token for guest cancellation", async () => {
    mockOne
      .mockReturnValueOnce(routeBooking) // getBookingRow in cancelBooking
      .mockReturnValueOnce(routeBooking); // getBookingRow in verifyAccessToken
    await expect(cancelBooking("BP-A1B2C3D4E5", null, "wrong-token")).rejects.toThrow(
      /Invalid access token/,
    );
  });

  it("throws notFound for nonexistent reference", async () => {
    mockOne.mockReturnValue(undefined);
    await expect(cancelBooking("BP-NONEXISTENT", null, testToken)).rejects.toThrow(
      /not found/i,
    );
  });

  it("succeeds for authenticated owner", async () => {
    mockOne
      .mockReturnValueOnce({ ...bookingRow, user_id: "owner_1", status: "pending" }) // ownedBooking in cancelBooking
      .mockReturnValueOnce({ ...bookingRow, user_id: "owner_1" }); // ownedBooking in final getBooking
    mockRun.mockReturnValue({ changes: 1, lastInsertRowid: 0 });
    mockAll.mockReturnValue([]);
    const result = await cancelBooking("BP-A1B2C3D4E5", "owner_1");
    expect(result.reference).toBe("BP-A1B2C3D4E5");
  });

  it("rejects authenticated non-owner", async () => {
    mockOne.mockReturnValueOnce({ ...bookingRow, user_id: "owner_1" });
    await expect(cancelBooking("BP-A1B2C3D4E5", "user_2")).rejects.toThrow(/not found/i);
  });
});
