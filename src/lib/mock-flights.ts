import type { Flight, FlightSearchQuery } from "@/types/api";

/**
 * Demonstration-only mock flight data.
 * Not backed by an API or database; used for frontend preview only.
 * Results are clearly marked as sample data.
 */
export const MOCK_FLIGHTS: Flight[] = [
  // Nairobi (NBO) â†’ Mombasa (MBA) â€” three distinct flights
  {
    id: "mock-flight-qh231-nbo-mba",
    flightNumber: "QH 231",
    airline: "Jambojet",
    airlineCode: "QH",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "mba", name: "Mombasa", code: "MBA" },
    departsAt: "2026-12-10T07:15:00Z",
    arrivesAt: "2026-12-10T08:15:00Z",
    durationMin: 60,
    priceCents: 450000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 70,
    seatsAvailable: 42,
    amenities: ["in-flight-snack"],
    image: "/images/cities/mombasa.webp",
  },
  {
    id: "mock-flight-kq301-nbo-mba",
    flightNumber: "KQ 301",
    airline: "Kenya Airways",
    airlineCode: "KQ",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "mba", name: "Mombasa", code: "MBA" },
    departsAt: "2026-12-10T09:30:00Z",
    arrivesAt: "2026-12-10T10:35:00Z",
    durationMin: 65,
    priceCents: 620000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 90,
    seatsAvailable: 18,
    amenities: ["in-flight-meal", "checked-baggage"],
    image: "/images/cities/mombasa.webp",
  },
  {
    id: "mock-flight-qh233-nbo-mba",
    flightNumber: "QH 233",
    airline: "Jambojet",
    airlineCode: "QH",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "mba", name: "Mombasa", code: "MBA" },
    departsAt: "2026-12-10T14:45:00Z",
    arrivesAt: "2026-12-10T15:45:00Z",
    durationMin: 60,
    priceCents: 480000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 70,
    seatsAvailable: 63,
    amenities: ["in-flight-snack"],
    image: "/images/cities/mombasa.webp",
  },

  // Nairobi (NBO) â†’ Kisumu (KIS)
  {
    id: "mock-flight-qh101-nbo-kis",
    flightNumber: "QH 101",
    airline: "Jambojet",
    airlineCode: "QH",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "kis", name: "Kisumu", code: "KIS" },
    departsAt: "2026-12-10T08:00:00Z",
    arrivesAt: "2026-12-10T09:10:00Z",
    durationMin: 70,
    priceCents: 380000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 70,
    seatsAvailable: 55,
    amenities: ["in-flight-snack"],
    image: "/images/cities/kisumu.webp",
  },
  {
    id: "mock-flight-kq103-nbo-kis",
    flightNumber: "KQ 103",
    airline: "Kenya Airways",
    airlineCode: "KQ",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "kis", name: "Kisumu", code: "KIS" },
    departsAt: "2026-12-10T12:00:00Z",
    arrivesAt: "2026-12-10T13:10:00Z",
    durationMin: 70,
    priceCents: 520000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 90,
    seatsAvailable: 31,
    amenities: ["in-flight-meal", "checked-baggage"],
    image: "/images/cities/kisumu.webp",
  },

  // Nairobi (NBO) â†’ Eldoret (EDL) â€” using Eldoret image, not Kitale
  {
    id: "mock-flight-qh151-nbo-edl",
    flightNumber: "QH 151",
    airline: "Jambojet",
    airlineCode: "QH",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "edl", name: "Eldoret", code: "EDL" },
    departsAt: "2026-12-10T10:00:00Z",
    arrivesAt: "2026-12-10T11:05:00Z",
    durationMin: 65,
    priceCents: 410000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 70,
    seatsAvailable: 49,
    amenities: ["in-flight-snack"],
    image: null,
  },

  // Mombasa (MBA) â†’ Nairobi (NBO)
  {
    id: "mock-flight-kq302-mba-nbo",
    flightNumber: "KQ 302",
    airline: "Kenya Airways",
    airlineCode: "KQ",
    origin: { id: "mba", name: "Mombasa", code: "MBA" },
    destination: { id: "nbo", name: "Nairobi", code: "NBO" },
    departsAt: "2026-12-10T11:30:00Z",
    arrivesAt: "2026-12-10T12:35:00Z",
    durationMin: 65,
    priceCents: 450000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 90,
    seatsAvailable: 24,
    amenities: ["in-flight-meal", "checked-baggage"],
    image: "/images/cities/mombasa.webp",
  },

  // Kisumu (KIS) â†’ Nairobi (NBO)
  {
    id: "mock-flight-qh102-kis-nbo",
    flightNumber: "QH 102",
    airline: "Jambojet",
    airlineCode: "QH",
    origin: { id: "kis", name: "Kisumu", code: "KIS" },
    destination: { id: "nbo", name: "Nairobi", code: "NBO" },
    departsAt: "2026-12-10T10:00:00Z",
    arrivesAt: "2026-12-10T11:10:00Z",
    durationMin: 70,
    priceCents: 380000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 70,
    seatsAvailable: 61,
    amenities: ["in-flight-snack"],
    image: "/images/cities/kisumu.webp",
  },

  // Nairobi (NBO) â†’ Dubai (DXB) â€” no local image asset; falls back to placeholder
  {
    id: "mock-flight-ek721-nbo-dxb",
    flightNumber: "EK 721",
    airline: "Emirates",
    airlineCode: "EK",
    origin: { id: "nbo", name: "Nairobi", code: "NBO" },
    destination: { id: "dxb", name: "Dubai", code: "DXB" },
    departsAt: "2026-12-10T02:00:00Z",
    arrivesAt: "2026-12-10T07:00:00Z",
    durationMin: 300,
    priceCents: 4500000,
    currency: "KES",
    cabinClass: "Economy",
    totalSeats: 300,
    seatsAvailable: 112,
    amenities: ["in-flight-meal", "checked-baggage", "entertainment"],
    image: null,
  },
];

function matchValue(queryValue: string | undefined, target: string): boolean {
  if (!queryValue) return true;
  const q = queryValue.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  return t.includes(q) || q.includes(t);
}

/**
 * Filters the mock flight set by a FlightSearchQuery.
 * Supports case-insensitive matching on airport codes and city names.
 * Returns an empty array for unsupported routes â€” never substitutes unrelated flights.
 */
export function getMockFlights(query: FlightSearchQuery): Flight[] {
  const from = query.from;
  const to = query.to;

  // If neither origin nor destination is specified, return no results (demo data only).
  if (!from && !to) return [];

  return MOCK_FLIGHTS.filter((flight) => {
    const fromMatch = matchValue(from, flight.origin.code) || matchValue(from, flight.origin.name);
    const toMatch = matchValue(to, flight.destination.code) || matchValue(to, flight.destination.name);
    return fromMatch && toMatch;
  });
}

