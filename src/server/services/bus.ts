import { all, one } from "../db";
import { badRequest, notFound } from "../http";
import { addDays, todayInNairobi, tripInstants } from "../time";
import { parseJsonArray } from "../util";
import { expireStaleBookings } from "./maintenance";

export type CityRow = {
  id: string;
  name: string;
  county: string | null;
  country: string;
};

type TripRow = {
  id: string;
  route_id: string;
  operator_id: string;
  depart_time: string;
  duration_min: number;
  price_cents: number;
  currency: string;
  bus_class: string;
  total_seats: number;
  amenities: string;
  operator_name: string;
  operator_rating: number;
  distance_km: number | null;
  origin_id: string;
  origin_name: string;
  destination_id: string;
  destination_name: string;
  booked_seats?: number;
};

const TRIP_SELECT = `
  SELECT sch.id, sch.route_id, sch.operator_id, sch.depart_time,
         rt.duration_min, sch.price_cents, sch.currency, sch.bus_class,
         sch.total_seats, sch.amenities,
         o.name AS operator_name, o.rating AS operator_rating,
         rt.distance_km,
         oc.id AS origin_id, oc.name AS origin_name,
         dc.id AS destination_id, dc.name AS destination_name,
         (SELECT COUNT(*) FROM booking_seats bs
           WHERE bs.schedule_id = sch.id AND bs.travel_date = ?) AS booked_seats
  FROM schedules sch
  JOIN routes rt ON rt.id = sch.route_id
  JOIN operators o ON o.id = sch.operator_id
  JOIN cities oc ON oc.id = rt.origin_city_id
  JOIN cities dc ON dc.id = rt.destination_city_id
`;

export function resolveCity(input: string): CityRow | undefined {
  const term = input.split(",")[0]?.trim().toLowerCase();
  if (!term) return undefined;
  return one<CityRow>(
    "SELECT id, name, county, country FROM cities WHERE lower(id) = ? OR lower(name) = ?",
    term,
    term,
  );
}

export function listCities(query: string, limit = 20): CityRow[] {
  const term = query.trim().toLowerCase();
  if (!term) {
    return all<CityRow>(
      "SELECT id, name, county, country FROM cities ORDER BY name LIMIT ?",
      Math.min(Math.max(limit, 1), 50),
    );
  }

  const like = `%${term}%`;
  return all<CityRow>(
    `SELECT id, name, county, country FROM cities
     WHERE lower(name) LIKE ? OR lower(county) LIKE ? OR lower(country) LIKE ?
     ORDER BY CASE WHEN lower(name) = ? THEN 0 ELSE 1 END, name
     LIMIT ?`,
    like,
    like,
    like,
    term,
    Math.min(Math.max(limit, 1), 50),
  );
}

export function searchRoutes(input: { origin?: string; destination?: string }): {
  id: string;
  origin: CityRow;
  destination: CityRow;
  distanceKm: number | null;
  durationMin: number;
  fromPriceCents: number | null;
  currency: string;
}[] {
  const origin = input.origin ? resolveCity(input.origin) : undefined;
  const destination = input.destination ? resolveCity(input.destination) : undefined;
  if (input.origin && !origin) return [];
  if (input.destination && !destination) return [];

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (origin) {
    conditions.push("r.origin_city_id = ?");
    params.push(origin.id);
  }
  if (destination) {
    conditions.push("r.destination_city_id = ?");
    params.push(destination.id);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = all<{
    id: string;
    origin_id: string;
    origin_name: string;
    origin_county: string | null;
    origin_country: string;
    destination_id: string;
    destination_name: string;
    destination_county: string | null;
    destination_country: string;
    distance_km: number | null;
    duration_min: number;
    from_price_cents: number | null;
    currency: string;
  }>(
    `SELECT r.id,
            oc.id AS origin_id, oc.name AS origin_name, oc.county AS origin_county, oc.country AS origin_country,
            dc.id AS destination_id, dc.name AS destination_name, dc.county AS destination_county, dc.country AS destination_country,
            r.distance_km, r.duration_min,
            (SELECT MIN(s.price_cents) FROM schedules s WHERE s.route_id = r.id) AS from_price_cents,
            r.currency
     FROM routes r
     JOIN cities oc ON oc.id = r.origin_city_id
     JOIN cities dc ON dc.id = r.destination_city_id
     ${where}
     ORDER BY oc.name, dc.name`,
    ...params,
  );

  return rows.map((row) => ({
    id: row.id,
    origin: {
      id: row.origin_id,
      name: row.origin_name,
      county: row.origin_county,
      country: row.origin_country,
    },
    destination: {
      id: row.destination_id,
      name: row.destination_name,
      county: row.destination_county,
      country: row.destination_country,
    },
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    fromPriceCents: row.from_price_cents,
    currency: row.currency,
  }));
}

export function requireTravelDate(value: string | null | undefined, field = "date"): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw badRequest(`"${field}" is required in YYYY-MM-DD format.`, { field });
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw badRequest(`"${field}" must be a valid calendar date.`, { field });
  }
  const today = todayInNairobi();
  if (value < today) {
    throw badRequest(`"${field}" cannot be in the past.`, { field });
  }
  if (value > addDays(today, 365)) {
    throw badRequest(`"${field}" must be within the next 365 days.`, { field });
  }
  return value;
}

export type Trip = {
  scheduleId: string;
  operator: { id: string; name: string; rating: number };
  route: {
    id: string;
    from: { id: string; name: string };
    to: { id: string; name: string };
    distanceKm: number | null;
  };
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  amenities: string[];
  totalSeats: number;
  seatsAvailable: number;
};

function toTrip(row: TripRow, travelDate: string): Trip {
  const { departureAt, arrivalAt } = tripInstants(travelDate, row.depart_time, row.duration_min);
  const booked = row.booked_seats ?? 0;
  return {
    scheduleId: row.id,
    operator: { id: row.operator_id, name: row.operator_name, rating: row.operator_rating },
    route: {
      id: row.route_id,
      from: { id: row.origin_id, name: row.origin_name },
      to: { id: row.destination_id, name: row.destination_name },
      distanceKm: row.distance_km,
    },
    travelDate,
    departureAt,
    arrivalAt,
    durationMin: row.duration_min,
    priceCents: row.price_cents,
    currency: row.currency,
    busClass: row.bus_class,
    amenities: parseJsonArray(row.amenities),
    totalSeats: row.total_seats,
    seatsAvailable: Math.max(0, row.total_seats - booked),
  };
}

export function searchTrips(input: {
  from: string;
  to: string;
  date: string;
  passengers: number;
}): {
  from: CityRow | null;
  to: CityRow | null;
  travelDate: string;
  passengers: number;
  trips: Trip[];
} {
  const travelDate = requireTravelDate(input.date);
  if (!Number.isInteger(input.passengers) || input.passengers < 1 || input.passengers > 6) {
    throw badRequest('"passengers" must be a whole number between 1 and 6.', { field: "passengers" });
  }

  const from = resolveCity(input.from);
  const to = resolveCity(input.to);
  if (!from || !to) {
    return { from: from ?? null, to: to ?? null, travelDate, passengers: input.passengers, trips: [] };
  }

  expireStaleBookings();

  const rows = all<TripRow>(
    `${TRIP_SELECT}
     WHERE rt.origin_city_id = ? AND rt.destination_city_id = ?
     ORDER BY sch.depart_time`,
    travelDate,
    from.id,
    to.id,
  );

  return {
    from,
    to,
    travelDate,
    passengers: input.passengers,
    trips: rows
      .map((row) => toTrip(row, travelDate))
      .filter((trip) => trip.seatsAvailable >= input.passengers),
  };
}

export function getTrip(scheduleId: string, date: string): Trip & { bookedSeats: number[] } {
  const travelDate = requireTravelDate(date);
  expireStaleBookings();

  const row = one<TripRow>(`${TRIP_SELECT} WHERE sch.id = ?`, travelDate, scheduleId);
  if (!row) throw notFound("That bus trip does not exist.");

  const booked = all<{ seat_number: number }>(
    "SELECT seat_number FROM booking_seats WHERE schedule_id = ? AND travel_date = ? ORDER BY seat_number",
    scheduleId,
    travelDate,
  );

  return { ...toTrip(row, travelDate), bookedSeats: booked.map((seat) => seat.seat_number) };
}

export type ScheduleRow = {
  id: string;
  route_id: string;
  operator_id: string;
  depart_time: string;
  duration_min: number;
  price_cents: number;
  currency: string;
  bus_class: string;
  total_seats: number;
  amenities: string;
  operator_name: string;
  origin_id: string;
  origin_name: string;
  destination_id: string;
  destination_name: string;
};

export function getSchedule(scheduleId: string): ScheduleRow | undefined {
  return one<ScheduleRow>(
    `SELECT sch.id, sch.route_id, sch.operator_id, sch.depart_time,
            rt.duration_min, sch.price_cents, sch.currency, sch.bus_class, sch.total_seats, sch.amenities,
            o.name AS operator_name,
            oc.id AS origin_id, oc.name AS origin_name,
            dc.id AS destination_id, dc.name AS destination_name
     FROM schedules sch
     JOIN routes rt ON rt.id = sch.route_id
     JOIN operators o ON o.id = sch.operator_id
     JOIN cities oc ON oc.id = rt.origin_city_id
     JOIN cities dc ON dc.id = rt.destination_city_id
     WHERE sch.id = ?`,
    scheduleId,
  );
}

export function listOperators(): { id: string; slug: string; name: string; rating: number }[] {
  return all<{ id: string; slug: string; name: string; rating: number }>(
    "SELECT id, slug, name, rating FROM operators ORDER BY name",
  );
}
