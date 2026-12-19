import { all, nowIso, one, run } from "../db";
import { badRequest, conflict, notFound } from "../http";
import { nightsBetween, todayInNairobi } from "../time";
import { parseJsonArray } from "../util";
import { requiredString, requiredNumber } from "../validate";
import { expireStaleBookings } from "./maintenance";
import type { HotelSummary } from "@/types/api";

type HotelRow = {
  id: string;
  slug: string;
  name: string;
  address: string;
  description: string;
  star_rating: number;
  guest_rating: number;
  review_count: number;
  image: string;
  amenities: string;
  city_id: string;
  city_name: string;
  city_county: string | null;
  city_country: string;
};

type RoomTypeRow = {
  id: string;
  hotel_id: string;
  name: string;
  description: string;
  price_per_night_cents: number;
  currency: string;
  max_adults: number;
  max_children: number;
  total_rooms: number;
  image: string | null;
};

const HOTEL_SELECT = `
  SELECT h.id, h.slug, h.name, h.address, h.description, h.star_rating, h.guest_rating,
         h.review_count, h.image, h.amenities,
         c.id AS city_id, c.name AS city_name, c.county AS city_county, c.country AS city_country
  FROM hotels h
  JOIN cities c ON c.id = h.city_id
`;

export type Stay = { checkIn: string; checkOut: string; nights: number };

export function validateStay(
  checkIn: string | null | undefined,
  checkOut: string | null | undefined,
): Stay | null {
  if (!checkIn && !checkOut) return null;
  if (!checkIn || !checkOut) {
    throw badRequest('Both "checkIn" and "checkOut" are required to check availability.', {
      field: !checkIn ? "checkIn" : "checkOut",
    });
  }

  for (const [field, value] of [
    ["checkIn", checkIn],
    ["checkOut", checkOut],
  ] as const) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw badRequest(`"${field}" must use the YYYY-MM-DD format.`, { field });
    }
  }

  if (checkIn < todayInNairobi()) {
    throw badRequest('"checkIn" cannot be in the past.', { field: "checkIn" });
  }
  if (checkOut <= checkIn) {
    throw badRequest('"checkOut" must be after "checkIn".', { field: "checkOut" });
  }

  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1 || nights > 30) {
    throw badRequest("Stays must be between 1 and 30 nights.", { field: "checkOut" });
  }

  return { checkIn, checkOut, nights };
}

async function bookedRooms(roomTypeId: string, stay: Stay): Promise<number> {
  const row = await one<{ booked: number }>(
    `SELECT COALESCE(SUM(br.rooms), 0) AS booked
     FROM booking_rooms br
     JOIN bookings b ON b.id = br.booking_id
     WHERE br.room_type_id = ?
       AND (b.status = 'confirmed' OR (b.status = 'pending' AND b.expires_at > ?))
       AND br.check_in < ? AND br.check_out > ?`,
    roomTypeId,
    nowIso(),
    stay.checkOut,
    stay.checkIn,
  );
  return row?.booked ?? 0;
}

export async function availableRooms(room: RoomTypeRow, stay: Stay): Promise<number> {
  return stay ? Math.max(0, room.total_rooms - (await bookedRooms(room.id, stay))) : room.total_rooms;
}

function roomFits(room: RoomTypeRow, rooms: number, adults: number, children: number): boolean {
  return room.max_adults * rooms >= adults && room.max_children * rooms >= children;
}

function serializeHotel(hotel: HotelRow) {
  return {
    id: hotel.id,
    slug: hotel.slug,
    name: hotel.name,
    address: hotel.address,
    description: hotel.description,
    starRating: hotel.star_rating,
    guestRating: hotel.guest_rating,
    reviewCount: hotel.review_count,
    image: hotel.image,
    amenities: parseJsonArray(hotel.amenities),
    city: {
      id: hotel.city_id,
      name: hotel.city_name,
      county: hotel.city_county,
      country: hotel.city_country,
    },
  };
}

export type HotelSearchInput = {
  destination?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  rooms: number;
  adults: number;
  children: number;
};

export async function searchHotels(input: HotelSearchInput) {
  if (!Number.isInteger(input.rooms) || input.rooms < 1 || input.rooms > 5) {
    throw badRequest('"rooms" must be a whole number between 1 and 5.', { field: "rooms" });
  }
  if (!Number.isInteger(input.adults) || input.adults < 1 || input.adults > 10) {
    throw badRequest('"adults" must be a whole number between 1 and 10.', { field: "adults" });
  }
  if (!Number.isInteger(input.children) || input.children < 0 || input.children > 10) {
    throw badRequest('"children" must be a whole number between 0 and 10.', { field: "children" });
  }

  const stay = validateStay(input.checkIn, input.checkOut);
  if (stay) await expireStaleBookings();

  const term = input.destination?.trim().toLowerCase() ?? "";
  const rows = term
    ? await all<HotelRow>(
        `${HOTEL_SELECT}
         WHERE lower(h.name) LIKE ? OR lower(h.slug) LIKE ? OR lower(c.name) LIKE ?
         ORDER BY h.guest_rating DESC, h.name`,
        `%${term}%`,
        `%${term}%`,
        `%${term}%`,
      )
    : await all<HotelRow>(`${HOTEL_SELECT} ORDER BY h.guest_rating DESC, h.name`);

  const hotels = await Promise.all(
    rows.map(async (hotelRow) => {
      const roomTypes = await all<RoomTypeRow>(
        "SELECT * FROM room_types WHERE hotel_id = ? ORDER BY price_per_night_cents",
        hotelRow.id,
      );
      const matching = await roomsWithDetails(roomTypes, stay, input);
      if (stay && matching.length === 0) return null;

      const cheapest = matching[0] ?? roomTypes[0];
      const cheapestPrice = (cheapest as { pricePerNightCents?: number; price_per_night_cents?: number }).pricePerNightCents ?? (cheapest as { pricePerNightCents?: number; price_per_night_cents?: number }).price_per_night_cents;
      return {
        ...serializeHotel(hotelRow),
        fromPricePerNightCents: cheapestPrice ?? null,
        currency: cheapest?.currency ?? "KES",
        availableRoomTypes: matching.length,
        nights: stay?.nights ?? null,
        lowestStayTotalCents: stay && cheapestPrice != null
          ? cheapestPrice * stay.nights * input.rooms
          : null,
      };
    }),
  );

  return hotels.filter((hotel) => hotel !== null);
}

async function roomsWithDetails(
  rooms: RoomTypeRow[],
  stay: Stay | null,
  input: HotelSearchInput,
) {
  const results: Array<{
    id: string;
    name: string;
    description: string;
    pricePerNightCents: number | null;
    currency: string;
    availableRoomTypes: number;
    nights: number | null;
    lowestStayTotalCents: number | null;
  }> = [];

  for (const room of rooms) {
    const matching = await roomsWithDetailsHelper([room], stay, input);
    if (stay && matching.length === 0) continue;

    const cheapest = matching[0] ?? room;
    results.push({
      id: room.id,
      name: room.name,
      description: room.description,
      pricePerNightCents: room.price_per_night_cents,
      currency: room.currency,
      availableRoomTypes: matching.length,
      nights: stay?.nights ?? null,
      lowestStayTotalCents: stay
        ? room.price_per_night_cents * stay.nights * input.rooms
        : null,
    });
  }

  return results;
}

async function roomsWithDetailsHelper(
  rooms: RoomTypeRow[],
  stay: Stay | null,
  input: HotelSearchInput,
) {
  const results: Array<{
    id: string;
    name: string;
    description: string;
    pricePerNightCents: number | null;
    currency: string;
    availableRoomTypes: number;
    nights: number | null;
    lowestStayTotalCents: number | null;
  }> = [];

  for (const room of rooms) {
    const available = stay ? await availableRooms(room, stay) : room.total_rooms;
    const fits = roomFits(room, input.rooms, input.adults, input.children);
    if (stay && (available === 0 || !fits)) continue;

    results.push({
      id: room.id,
      name: room.name,
      description: room.description,
      pricePerNightCents: room.price_per_night_cents,
      currency: room.currency,
      availableRoomTypes: available,
      nights: stay?.nights ?? null,
      lowestStayTotalCents: stay
        ? room.price_per_night_cents * stay.nights * input.rooms
        : null,
    });
  }

  return results;
}

export async function getHotel(
  slug: string,
  input: {
    checkIn?: string | null;
    checkOut?: string | null;
    rooms: number;
    adults: number;
    children: number;
  },
) {
  const hotel = await one<HotelRow>(`${HOTEL_SELECT} WHERE lower(h.slug) = lower(?)`, slug);
  if (!hotel) throw notFound("Hotel not found.");

  const stay = validateStay(input.checkIn, input.checkOut);
  if (stay) await expireStaleBookings();

  const rooms = await all<RoomTypeRow>(
    "SELECT * FROM room_types WHERE hotel_id = ? ORDER BY price_per_night_cents",
    hotel.id,
  );

  const roomsWithAvailability = await Promise.all(
    rooms.map(async (room) => ({
      room,
      available: stay ? await availableRooms(room, stay) : room.total_rooms,
    })),
  );

  const roomsWithDetails = roomsWithAvailability.map(({ room, available }) => {
    const fits = roomFits(room, input.rooms, input.adults, input.children);
    return {
      id: room.id,
      name: room.name,
      description: room.description,
      pricePerNightCents: room.price_per_night_cents,
      currency: room.currency,
      maxAdults: room.max_adults,
      maxChildren: room.max_children,
      totalRooms: room.total_rooms,
      availableRooms: available,
      fitsGuests: fits,
      bookable: fits && available >= input.rooms,
      image: room.image,
      stayTotalCents: stay ? room.price_per_night_cents * stay.nights * input.rooms : null,
    };
  });

  return {
    ...serializeHotel(hotel),
    stay,
    rooms: roomsWithDetails,
  };
}

export type RoomTypeDetail = RoomTypeRow & {
  hotel_id: string;
  hotel_slug: string;
  hotel_name: string;
  hotel_image: string;
  hotel_address: string;
  city_name: string;
  city_country: string;
};

export async function getRoomType(roomTypeId: string): Promise<RoomTypeDetail | undefined> {
  return await one<RoomTypeDetail>(
    `SELECT rt.*, h.id AS hotel_id, h.slug AS hotel_slug, h.name AS hotel_name,
            h.image AS hotel_image, h.address AS hotel_address,
            c.name AS city_name, c.country AS city_country
     FROM room_types rt
     JOIN hotels h ON h.id = rt.hotel_id
     JOIN cities c ON c.id = h.city_id
     WHERE rt.id = ?`,
    roomTypeId,
  );
}

export async function countAvailableRooms(roomTypeId: string, stay: Stay): Promise<number> {
  const room = await one<RoomTypeRow>("SELECT * FROM room_types WHERE id = ?", roomTypeId);
  if (!room) return 0;
  return Math.max(0, room.total_rooms - (await bookedRooms(roomTypeId, stay)));
}

export type CreateHotelInput = {
  name: string;
  slug?: string;
  cityId: string;
  address: string;
  description: string;
  starRating: number;
  guestRating?: number;
  image: string;
  amenities?: string[];
};

export async function createHotel(input: CreateHotelInput): Promise<HotelSummary> {
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 200 });

  // Auto-generate slug from name if not provided.
  const defaultSlug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = requiredString({ slug: input.slug ?? defaultSlug }, "slug", { min: 2, max: 200 });

  const cityId = requiredString({ cityId: input.cityId }, "cityId", { min: 1 });

  // Validate city exists.
  const city = await one<{ id: string; name: string }>(
    "SELECT id, name FROM cities WHERE id = ?",
    cityId,
  );
  if (!city) throw notFound("City not found.");

  const address = requiredString({ address: input.address }, "address", { min: 5, max: 500 });
  const description = requiredString({ description: input.description }, "description", {
    min: 10,
    max: 2000,
  });
  const starRating = requiredNumber({ starRating: input.starRating }, "starRating", {
    min: 1,
    max: 5,
    integer: true,
  });
  const guestRating = requiredNumber({ guestRating: input.guestRating ?? 0 }, "guestRating", {
    min: 0,
    max: 5,
  });
  const image = requiredString({ image: input.image ?? "" }, "image", { min: 1, max: 500 });
  const amenities = input.amenities ?? [];

  // Check slug uniqueness.
  const existingSlug = await one<{ id: string }>("SELECT id FROM hotels WHERE slug = ?", slug);
  if (existingSlug) {
    throw conflict("slug_taken", "A hotel with this slug already exists.", { field: "slug" });
  }

  const now = nowIso();
  const id = `htl_${slug}`;

  await run(
    `INSERT INTO hotels
       (id, slug, name, city_id, address, description, star_rating, guest_rating, review_count, image, amenities, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    id,
    slug,
    name,
    cityId,
    address,
    description,
    starRating,
    guestRating,
    image,
    JSON.stringify(amenities),
    now,
  );

  const row = await one<HotelRow>(`${HOTEL_SELECT} WHERE h.id = ?`, id);
  if (!row) throw notFound("Hotel not found after creation.");

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    address: row.address,
    description: row.description,
    starRating: row.star_rating,
    guestRating: row.guest_rating,
    reviewCount: row.review_count,
    image: row.image,
    amenities: parseJsonArray(row.amenities),
    city: {
      id: row.city_id,
      name: row.city_name,
      county: row.city_county ?? "",
      country: row.city_country,
    },
    fromPricePerNightCents: null,
    currency: "KES",
    availableRoomTypes: 0,
    nights: null,
    lowestStayTotalCents: null,
  };
}
