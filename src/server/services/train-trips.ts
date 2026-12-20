import { all, one } from "../db";
import { badRequest, notFound } from "../http";
import { tripInstants } from "../time";
import { parseJsonArray } from "../util";
import { requireTravelDate } from "./bus";
import { expireStaleBookings } from "./maintenance";
import type { TrainRouteOption, TrainStationOption, TrainTrip, TrainTripDetail } from "@/types/api";

type StationRow = { id: string; code: string; name: string; full_name: string };

type TrainTripRow = {
  id: string;
  depart_time: string;
  duration_min: number;
  price_cents: number;
  currency: string;
  train_class: string;
  total_seats: number;
  amenities: string;
  operator_id: string;
  operator_name: string;
  operator_rating: number;
  operator_logo_url: string | null;
  train_name: string | null;
  train_number: string | null;
  distance_km: number | null;
  origin_id: string;
  origin_code: string;
  origin_name: string;
  destination_id: string;
  destination_code: string;
  destination_name: string;
  booked_seats?: number;
};

const TRAIN_TRIP_SELECT = `
  SELECT ts.id, ts.depart_time, ts.duration_min, ts.price_cents, ts.currency, ts.train_class,
         ts.total_seats, ts.amenities,
         o.id AS operator_id, o.name AS operator_name, o.rating AS operator_rating, o.logo_url AS operator_logo_url,
         tr.name AS train_name, tr.train_number AS train_number,
         trr.distance_km,
         os.id AS origin_id, os.code AS origin_code, os.name AS origin_name,
         ds.id AS destination_id, ds.code AS destination_code, ds.name AS destination_name,
         (SELECT COUNT(*) FROM train_booking_seats tbs
            WHERE tbs.train_schedule_id = ts.id AND tbs.travel_date = ?) AS booked_seats
  FROM train_schedules ts
  JOIN train_routes trr ON trr.id = ts.train_route_id
  JOIN train_stations os ON os.id = trr.origin_station_id
  JOIN train_stations ds ON ds.id = trr.destination_station_id
  JOIN operators o ON o.id = ts.operator_id
  LEFT JOIN trains tr ON tr.id = ts.train_id
`;

// A train trip is on sale only while the schedule, its route, both stations and its operator are active.
const TRAIN_BOOKABLE = `ts.status = 'active' AND trr.status = 'active' AND os.status = 'active'
  AND ds.status = 'active' AND o.status = 'active'`;

function toTrainTrip(row: TrainTripRow, travelDate: string): TrainTrip {
  const instants = tripInstants(travelDate, row.depart_time, row.duration_min);
  const booked = Number(row.booked_seats ?? 0);
  return {
    scheduleId: row.id,
    operator: {
      id: row.operator_id,
      name: row.operator_name,
      rating: row.operator_rating,
      logoUrl: row.operator_logo_url,
    },
    train: row.train_number || row.train_name ? { number: row.train_number, name: row.train_name } : null,
    route: {
      from: { id: row.origin_id, code: row.origin_code, name: row.origin_name },
      to: { id: row.destination_id, code: row.destination_code, name: row.destination_name },
      distanceKm: row.distance_km,
    },
    travelDate,
    departureAt: instants.departureAt,
    arrivalAt: instants.arrivalAt,
    durationMin: row.duration_min,
    priceCents: row.price_cents,
    currency: row.currency,
    trainClass: row.train_class,
    amenities: parseJsonArray(row.amenities),
    totalSeats: row.total_seats,
    seatsAvailable: Math.max(0, row.total_seats - booked),
  };
}

export async function listActiveTrainStations(): Promise<TrainStationOption[]> {
  const rows = await all<StationRow>(
    "SELECT id, code, name, full_name FROM train_stations WHERE status = 'active' ORDER BY name",
  );
  return rows.map((row) => ({ id: row.id, code: row.code, name: row.name, fullName: row.full_name }));
}

/**
 * Every station pair a customer can actually travel between right now: an active schedule on an
 * active route with active stations and operator. The search form offers only these, so a
 * customer can never pick a combination that has no train.
 */
export async function listBookableTrainRoutes(): Promise<TrainRouteOption[]> {
  const rows = await all<{
    from_code: string;
    from_name: string;
    to_code: string;
    to_name: string;
    min_price: number;
    currency: string;
  }>(
    `SELECT os.code AS from_code, os.name AS from_name, ds.code AS to_code, ds.name AS to_name,
            MIN(ts.price_cents) AS min_price, MIN(ts.currency) AS currency
       FROM train_schedules ts
       JOIN train_routes trr ON trr.id = ts.train_route_id
       JOIN train_stations os ON os.id = trr.origin_station_id
       JOIN train_stations ds ON ds.id = trr.destination_station_id
       JOIN operators o ON o.id = ts.operator_id
      WHERE ${TRAIN_BOOKABLE}
      GROUP BY os.code, os.name, ds.code, ds.name
      ORDER BY os.name, ds.name`,
  );
  return rows.map((row) => ({
    fromCode: row.from_code,
    fromName: row.from_name,
    toCode: row.to_code,
    toName: row.to_name,
    fromPriceCents: Number(row.min_price),
    currency: row.currency,
  }));
}

/** Finds a station from an id, a code such as "NBO", or a name such as "Nairobi". */
export async function resolveTrainStation(input: string): Promise<StationRow | undefined> {
  const value = input.trim();
  if (!value) return undefined;
  return await one<StationRow>(
    `SELECT id, code, name, full_name FROM train_stations
      WHERE status = 'active'
        AND (id = ? OR UPPER(code) = UPPER(?) OR LOWER(name) = LOWER(?) OR LOWER(full_name) = LOWER(?))
      LIMIT 1`,
    value,
    value,
    value,
    value,
  );
}

export async function searchTrainTrips(input: {
  from: string;
  to: string;
  date: string;
  passengers: number;
}): Promise<{
  from: TrainStationOption | null;
  to: TrainStationOption | null;
  travelDate: string;
  passengers: number;
  trips: TrainTrip[];
}> {
  const travelDate = requireTravelDate(input.date);
  if (!Number.isInteger(input.passengers) || input.passengers < 1 || input.passengers > 6) {
    throw badRequest('"passengers" must be a whole number between 1 and 6.', { field: "passengers" });
  }

  const option = (row: StationRow | undefined): TrainStationOption | null =>
    row ? { id: row.id, code: row.code, name: row.name, fullName: row.full_name } : null;

  const from = await resolveTrainStation(input.from);
  const to = await resolveTrainStation(input.to);
  if (!from || !to) {
    return { from: option(from), to: option(to), travelDate, passengers: input.passengers, trips: [] };
  }

  await expireStaleBookings();

  const rows = await all<TrainTripRow>(
    `${TRAIN_TRIP_SELECT}
     WHERE trr.origin_station_id = ? AND trr.destination_station_id = ? AND ${TRAIN_BOOKABLE}
     ORDER BY ts.depart_time`,
    travelDate,
    from.id,
    to.id,
  );

  return {
    from: option(from),
    to: option(to),
    travelDate,
    passengers: input.passengers,
    trips: rows
      .map((row) => toTrainTrip(row, travelDate))
      .filter((trip) => trip.seatsAvailable >= input.passengers),
  };
}

export async function getTrainTrip(scheduleId: string, date: string): Promise<TrainTripDetail> {
  const travelDate = requireTravelDate(date);
  await expireStaleBookings();

  const row = await one<TrainTripRow>(
    `${TRAIN_TRIP_SELECT} WHERE ts.id = ? AND ${TRAIN_BOOKABLE}`,
    travelDate,
    scheduleId,
  );
  if (!row) throw notFound("That train trip does not exist.");

  const booked = await all<{ seat_number: number }>(
    "SELECT seat_number FROM train_booking_seats WHERE train_schedule_id = ? AND travel_date = ? ORDER BY seat_number",
    scheduleId,
    travelDate,
  );
  return { ...toTrainTrip(row, travelDate), bookedSeats: booked.map((seat) => Number(seat.seat_number)) };
}

/** The sellable schedule (price, seats, currency) behind a train booking request, or a 404. */
export async function getBookableTrainSchedule(scheduleId: string) {
  const row = await one<{ id: string; price_cents: number; currency: string; total_seats: number }>(
    `SELECT ts.id, ts.price_cents, ts.currency, ts.total_seats
       FROM train_schedules ts
       JOIN train_routes trr ON trr.id = ts.train_route_id
       JOIN train_stations os ON os.id = trr.origin_station_id
       JOIN train_stations ds ON ds.id = trr.destination_station_id
       JOIN operators o ON o.id = ts.operator_id
      WHERE ts.id = ? AND ${TRAIN_BOOKABLE}`,
    scheduleId,
  );
  if (!row) throw notFound("That train trip does not exist.");
  return row;
}
