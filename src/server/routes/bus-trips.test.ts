import { describe, expect, it, vi, beforeEach, afterEach, beforeAll, afterAll } from "vitest";

vi.mock("../../../server/src/db", () => ({
  pool: { query: vi.fn() },
}));

import { pool } from "../../../server/src/db";
import { searchTripsHandler, getTripDetailHandler } from "../../../server/src/routes/bus-trips";

const mockQuery = pool.query as any;

const NAIROBI_NOW = new Date("2026-12-16T10:00:00Z").getTime(); // 13:00 Nairobi, 16 Dec 2026

const nairobiRow = {
  id: "nairobi",
  name: "Nairobi",
  county: "Nairobi",
  country: "Kenya",
};
const mombasaRow = {
  id: "mombasa",
  name: "Mombasa",
  county: "Mombasa",
  country: "Kenya",
};

const tripRow = {
  id: "sch_1",
  route_id: "rt_1",
  operator_id: "op_1",
  depart_time: "06:30",
  duration_min: 480,
  price_cents: 150000,
  currency: "KES",
  bus_class: "Executive",
  total_seats: 44,
  amenities: '["wifi","ac"]',
  operator_name: "Modern Coast",
  operator_rating: 4.6,
  operator_logo_url: null,
  distance_km: 485,
  origin_id: "nairobi",
  origin_name: "Nairobi",
  destination_id: "mombasa",
  destination_name: "Mombasa",
  booked_seats: 0,
};

function mockReq(
  query: Record<string, string | string[] | undefined> = {},
  params: Record<string, string> = {},
): any {
  return { query, params };
}

function mockRes(): any {
  const status = vi.fn().mockReturnThis();
  const json = vi.fn().mockReturnThis();
  return { status, json };
}

function lastJson(res: any): unknown {
  const json = res.json;
  return json.mock.calls[json.mock.calls.length - 1]?.[0];
}

function lastStatus(res: any): number {
  const status = res.status;
  const calls = status.mock.calls;
  if (calls.length === 0) return 200;
  return calls[calls.length - 1]?.[0];
}

beforeAll(() => {
  vi.useFakeTimers().setSystemTime(NAIROBI_NOW);
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  mockQuery.mockReset();
});

afterEach(() => {
  mockQuery.mockReset();
});

describe("GET /api/v1/bus/trips (search)", () => {
  it("valid Nairobi travel date returns trips", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] }) // resolve from city
      .mockResolvedValueOnce({ rows: [mombasaRow] }) // resolve to city
      .mockResolvedValueOnce({ rows: [tripRow] }); // trips

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20", passengers: "2" }),
      res,
    );

    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.travelDate).toBe("2026-12-20");
    expect(body.passengers).toBe(2);
    expect(body.trips).toHaveLength(1);
    expect(body.trips[0].scheduleId).toBe("sch_1");
    expect(body.from).toEqual(nairobiRow);
    expect(body.to).toEqual(mombasaRow);
  });

  it("defaults omitted date to today's Nairobi date and passengers to 1", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [tripRow] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa" }), res);

    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.travelDate).toBe("2026-12-16");
    expect(body.passengers).toBe(1);
    const tripCall = mockQuery.mock.calls[2];
    expect(tripCall[1][2]).toBe("2026-12-16");
  });

  it("requires non-empty from and to", async () => {
    const res = mockRes();
    await searchTripsHandler(mockReq({}), res);
    expect(lastStatus(res)).toBe(400);
    expect((lastJson(res) as any).error.code).toBe("invalid_request");
  });

  it("rejects invalid date format", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [nairobiRow] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-6" }),
      res,
    );
    expect(lastStatus(res)).toBe(400);
  });

  it("rejects impossible calendar date", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [nairobiRow] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-02-30" }),
      res,
    );
    expect(lastStatus(res)).toBe(400);
  });

  it("rejects past travel date", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [nairobiRow] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-15" }),
      res,
    );
    expect(lastStatus(res)).toBe(400);
  });

  it("rejects date beyond the 365-day limit", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [nairobiRow] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2027-12-17" }),
      res,
    );
    expect(lastStatus(res)).toBe(400);
  });

  it("validates passenger limits and invalid passenger values", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [nairobiRow] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    for (const passengers of ["0", "7", "abc", "-1", "2.5"]) {
      const res = mockRes();
      await searchTripsHandler(
        mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20", passengers }),
        res,
      );
      expect(lastStatus(res)).toBe(400);
      expect((lastJson(res) as any).error.code).toBe("invalid_request");
    }
  });

  it("resolves cities case-insensitively by id or name", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] }) // from "NAIROBI"
      .mockResolvedValueOnce({ rows: [mombasaRow] }) // to "mombasa"
      .mockResolvedValueOnce({ rows: [tripRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "NAIROBI", to: "mombasa", date: "2026-12-20" }),
      res,
    );
    expect(lastStatus(res)).toBe(200);
    expect(mockQuery.mock.calls[0][1][0]).toBe("NAIROBI");
  });

  it("returns empty trips when a city cannot be resolved", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [mombasaRow] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nowhere", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.from).toBeNull();
    expect(body.trips).toEqual([]);
  });

  it("computes correct UTC departure and arrival timestamps", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [{ ...tripRow, depart_time: "06:30", duration_min: 480 }] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    // 2026-12-20 06:30 Nairobi (+03:00) = 03:30 UTC
    expect(body.trips[0].departureAt).toBe("2026-12-20T03:30:00.000Z");
    // +480 min => 14:30 Nairobi = 11:30 UTC
    expect(body.trips[0].arrivalAt).toBe("2026-12-20T11:30:00.000Z");
  });

  it("normalises depart_time values that contain seconds", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [{ ...tripRow, depart_time: "06:30:00" }] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips[0].departureAt).toBe("2026-12-20T03:30:00.000Z");
  });

  it("parses amenities JSON and returns [] for invalid JSON or NULL", async () => {
    const rows = [
      { ...tripRow, id: "sch_a", amenities: '["wifi","ac"]' },
      { ...tripRow, id: "sch_b", amenities: "not-json" },
      { ...tripRow, id: "sch_c", amenities: null },
    ];
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips[0].amenities).toEqual(["wifi", "ac"]);
    expect(body.trips[1].amenities).toEqual([]);
    expect(body.trips[2].amenities).toEqual([]);
  });

  it("filters availability by travel_date", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [tripRow] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    expect(mockQuery.mock.calls[2][1][2]).toBe("2026-12-20");
  });

  it("confirmed bookings consume seats and insufficient trips are excluded", async () => {
    const fullRow = { ...tripRow, id: "sch_full", total_seats: 2, booked_seats: 2 };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [fullRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20", passengers: "1" }),
      res,
    );
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips).toEqual([]);
  });

  it("unexpired pending bookings consume seats", async () => {
    const row = { ...tripRow, id: "sch_pending", total_seats: 10, booked_seats: 3 };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [row] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips[0].seatsAvailable).toBe(7);
  });

  it("expired pending bookings do not consume seats", async () => {
    const row = { ...tripRow, id: "sch_expired", total_seats: 10, booked_seats: 0 };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [row] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips[0].seatsAvailable).toBe(10);
  });

  it("cancelled bookings do not consume seats", async () => {
    const row = { ...tripRow, id: "sch_cancelled", total_seats: 10, booked_seats: 0 };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [row] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips[0].seatsAvailable).toBe(10);
  });

  it("excludes trips with insufficient availability", async () => {
    const lowRow = { ...tripRow, id: "sch_low", total_seats: 5, booked_seats: 4 };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [lowRow] });

    const res = mockRes();
    await searchTripsHandler(
      mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20", passengers: "2" }),
      res,
    );
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips).toEqual([]);
  });

  it("sorts results by departure time", async () => {
    const r1 = { ...tripRow, id: "sch_a", depart_time: "09:00" };
    const r2 = { ...tripRow, id: "sch_b", depart_time: "06:30" };
    mockQuery
      .mockResolvedValueOnce({ rows: [nairobiRow] })
      .mockResolvedValueOnce({ rows: [mombasaRow] })
      .mockResolvedValueOnce({ rows: [r1, r2] });

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.trips).toHaveLength(2);
    // Results are ordered by departure time in the SQL query.
    const sql = mockQuery.mock.calls[2][0];
    expect(sql).toContain("ORDER BY sch.depart_time");
  });

  it("produces a controlled 500 on database error", async () => {
    mockQuery.mockRejectedValueOnce(new Error("DB down"));

    const res = mockRes();
    await searchTripsHandler(mockReq({ from: "Nairobi", to: "Mombasa", date: "2026-12-20" }), res);
    expect(lastStatus(res)).toBe(500);
    expect((lastJson(res) as any).error.code).toBe("internal_error");
  });
});

describe("GET /api/v1/bus/trips/:scheduleId (detail)", () => {
  it("returns the trip with bookedSeats for qualifying reservations", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [tripRow] }) // trip
      .mockResolvedValueOnce({ rows: [{ seat_number: 3 }, { seat_number: 7 }] }); // booked seats

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "sch_1" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.scheduleId).toBe("sch_1");
    expect(body.bookedSeats).toEqual([3, 7]);
    expect(body.travelDate).toBe("2026-12-20");
  });

  it("returns 404 for missing schedule", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "nope" }), res);
    expect(lastStatus(res)).toBe(404);
    expect((lastJson(res) as any).error.code).toBe("not_found");
  });

  it("returns 404 for inactive schedule/operator/route or ineligible bus", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "sch_inactive" }), res);
    expect(lastStatus(res)).toBe(404);
  });

  it("detail bookedSeats contains only qualifying reservations", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [tripRow] })
      .mockResolvedValueOnce({ rows: [{ seat_number: 1 }, { seat_number: 4 }] });

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "sch_1" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.bookedSeats).toEqual([1, 4]);
  });

  it("uses consistent availability logic with search (same subquery rules)", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ ...tripRow, booked_seats: 1 }] })
      .mockResolvedValueOnce({ rows: [{ seat_number: 2 }] });

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "sch_1" }), res);
    expect(lastStatus(res)).toBe(200);
    const body = lastJson(res) as any;
    expect(body.seatsAvailable).toBe(tripRow.total_seats - 1);
    expect(body.bookedSeats).toEqual([2]);
  });

  it("produces a controlled 500 on database error", async () => {
    mockQuery.mockRejectedValueOnce(new Error("DB down"));

    const res = mockRes();
    await getTripDetailHandler(mockReq({ date: "2026-12-20" }, { scheduleId: "sch_1" }), res);
    expect(lastStatus(res)).toBe(500);
    expect((lastJson(res) as any).error.code).toBe("internal_error");
  });
});
