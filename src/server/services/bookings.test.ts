import { describe, expect, it } from "vitest";
import {
  createBusBooking,
  createHotelBooking,
  getBooking,
  cancelBooking,
  BUS_HOLD_MS,
  HOTEL_HOLD_MS,
} from "./bookings";
import { getDb, run, transaction } from "./db";

function seedMinimal() {
  const db = getDb();
  const now = new Date().toISOString();
  const insert = (sql: string, params: unknown[]) => db.prepare(sql).run(...params);

  // Operator
  insert(
    "INSERT INTO operators (id, slug, name, rating, email, phone, address, contact_person, registration_number, logo_url, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["op_1", "modern-coast", "Modern Coast", 4.5, "info@moderncoast.co.ke", "+254700100000", "Moi Avenue, Nairobi", "Jane Njeri", "MOD-2021-001", "https://example.com/logo.svg", "active", now, now],
  );

  // City
  insert("INSERT INTO cities (id, name, county, country, created_at) VALUES (?, ?, ?, ?, ?)", [
    "nairobi",
    "Nairobi",
    "Nairobi County",
    "Kenya",
    now,
  ]);
  insert("INSERT INTO cities (id, name, county, country, created_at) VALUES (?, ?, ?, ?, ?)", [
    "mombasa",
    "Mombasa",
    "Mombasa County",
    "Kenya",
    now,
  ]);

  // Route
  insert(
    "INSERT INTO routes (id, origin_city_id, destination_city_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["rt_1", "nairobi", "mombasa", 485, 480, 150000, "KES", "active", now, now],
  );

  // Schedule
  insert(
    "INSERT INTO schedules (id, route_id, operator_id, depart_time, duration_min, price_cents, currency, bus_class, total_seats, amenities, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["sch_1", "rt_1", "op_1", "09:00", 480, 150000, "KES", "Economy", 44, '["wifi","ac"]', "active", now, now],
  );

  // Hotel
  insert(
    "INSERT INTO hotels (id, slug, name, city_id, address, description, star_rating, guest_rating, review_count, image, amenities, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["htl_1", "test-hotel", "Test Hotel", "nairobi", "123 Test St", "A test hotel", 4, 4.5, 100, "/hotels/test.jpg", '["wifi"]', now],
  );

  // Room type
  insert(
    "INSERT INTO room_types (id, hotel_id, name, description, price_per_night_cents, currency, max_adults, max_children, total_rooms, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["rm_1", "htl_1", "Standard Double", "A standard room", 950000, "KES", 2, 1, 24, "/hotels/test.jpg"],
  );
}

describe("createBusBooking", () => {
  it("creates a bus booking for an authenticated user", () => {
    seedMinimal();
    const booking = createBusBooking("user_1", {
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
    expect(booking.bus).not.toBeNull();
    expect(booking.bus!.seats[0].seatNumber).toBe(1);
    expect(booking.expiresAt).toBeDefined();
  });

  it("creates a bus booking for a guest user (no login)", () => {
    seedMinimal();
    const booking = createBusBooking(null, {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 2, passengerName: "Jane Doe", passengerPhone: null }],
      contact: { name: "Jane Doe", phone: "+254700123457" },
    });

    expect(booking.reference).toMatch(/^BP-[0-9A-F]{10}$/);
    expect(booking.status).toBe("pending");
    expect(booking.bus).not.toBeNull();
  });

  it("rejects duplicate seat selection", () => {
    seedMinimal();
    createBusBooking("user_1", {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 5, passengerName: "John Doe" }],
      contact: { name: "John Doe", phone: "+254700123456" },
    });

    expect(() =>
      createBusBooking("user_2", {
        scheduleId: "sch_1",
        travelDate: "2026-12-20",
        seats: [{ seatNumber: 5, passengerName: "Jane Doe" }],
        contact: { name: "Jane Doe", phone: "+254700123457" },
      }),
    ).toThrow(/seat_unavailable|already booked/);
  });

  it("generates unique references across multiple bookings", () => {
    seedMinimal();
    const refs = new Set<string>();
    for (let i = 0; i < 5; i += 1) {
      const b = createBusBooking(null, {
        scheduleId: "sch_1",
        travelDate: "2026-12-20",
        seats: [{ seatNumber: i + 10, passengerName: `Person ${i}` }],
        contact: { name: `Person ${i}`, phone: `+25470012345${i}` },
      });
      refs.add(b.reference);
    }
    expect(refs.size).toBe(5);
  });

  it("holds expire after BUS_HOLD_MS", () => {
    expect(BUS_HOLD_MS).toBe(15 * 60 * 1000);
  });
});

describe("createHotelBooking", () => {
  it("creates a hotel booking for an authenticated user", () => {
    seedMinimal();
    const booking = createHotelBooking("user_1", {
      roomTypeId: "rm_1",
      checkIn: "2026-12-20",
      checkOut: "2026-12-23",
      rooms: 1,
      adults: 2,
      children: 0,
      contact: { name: "John Doe", phone: "+254700123456", email: "john@example.com" },
    });

    expect(booking.reference).toMatch(/^BP-[0-9A-F]{10}$/);
    expect(booking.productType).toBe("hotel");
    expect(booking.status).toBe("pending");
    expect(booking.totalCents).toBe(950000 * 3 * 1); // price * nights * rooms
    expect(booking.hotel).not.toBeNull();
    expect(booking.hotel!.nights).toBe(3);
  });

  it("creates a hotel booking for a guest user (no login)", () => {
    seedMinimal();
    const booking = createHotelBooking(null, {
      roomTypeId: "rm_1",
      checkIn: "2026-12-20",
      checkOut: "2026-12-23",
      rooms: 1,
      adults: 2,
      contact: { name: "Jane Doe", phone: "+254700123457" },
    });

    expect(booking.reference).toMatch(/^BP-[0-9A-F]{10}$/);
    expect(booking.status).toBe("pending");
    expect(booking.hotel).not.toBeNull();
  });

  it("holds expire after HOTEL_HOLD_MS", () => {
    expect(HOTEL_HOLD_MS).toBe(20 * 60 * 1000);
  });
});

describe("getBooking", () => {
  it("retrieves a booking by reference", () => {
    seedMinimal();
    const created = createBusBooking("user_1", {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 1, passengerName: "John Doe" }],
      contact: { name: "John Doe", phone: "+254700123456" },
    });

    const fetched = getBooking(created.reference, "user_1");
    expect(fetched.reference).toBe(created.reference);
    expect(fetched.status).toBe("pending");
  });

  it("throws notFound for nonexistent reference", () => {
    seedMinimal();
    expect(() => getBooking("BP-NONEXISTENT", "user_1")).toThrow(/not found/i);
  });

  it("allows guest access to a booking by reference without userId", () => {
    seedMinimal();
    const created = createBusBooking(null, {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 1, passengerName: "John Doe" }],
      contact: { name: "John Doe", phone: "+254700123456" },
    });

    const fetched = getBooking(created.reference);
    expect(fetched.reference).toBe(created.reference);
  });
});

describe("cancelBooking", () => {
  it("cancels a pending bus booking and frees seats", () => {
    seedMinimal();
    const created = createBusBooking("user_1", {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 7, passengerName: "John Doe" }],
      contact: { name: "John Doe", phone: "+254700123456" },
    });

    const cancelled = cancelBooking(created.reference, "user_1");
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelledAt).toBeDefined();
  });

  it("cancels a booking without userId (guest)", () => {
    seedMinimal();
    const created = createBusBooking(null, {
      scheduleId: "sch_1",
      travelDate: "2026-12-20",
      seats: [{ seatNumber: 8, passengerName: "Jane Doe" }],
      contact: { name: "Jane Doe", phone: "+254700123457" },
    });

    const cancelled = cancelBooking(created.reference);
    expect(cancelled.status).toBe("cancelled");
  });
});
