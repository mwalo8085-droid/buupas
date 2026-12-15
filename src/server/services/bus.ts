import { all, one, newId, run, type SqlValue } from "../db";
import { badRequest, conflict, notFound } from "../http";
import { addDays, todayInNairobi, tripInstants } from "../time";
import { parseJsonArray } from "../util";
import {
  optionalNumber,
  optionalString,
  requiredEnum,
  requiredNumber,
  requiredString,
} from "../validate";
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
  operator_logo_url: string | null;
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
         o.name AS operator_name, o.rating AS operator_rating, o.logo_url AS operator_logo_url,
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
  operator: { id: string; name: string; rating: number; logoUrl: string | null };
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
    operator: { id: row.operator_id, name: row.operator_name, rating: row.operator_rating, logoUrl: row.operator_logo_url },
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

export type OperatorStatus = "active" | "inactive";

export type Operator = {
  id: string;
  slug: string;
  name: string;
  rating: number;
  email: string | null;
  phone: string | null;
  address: string | null;
  contactPerson: string | null;
  registrationNumber: string | null;
  logoUrl: string | null;
  status: OperatorStatus;
  createdAt: string;
  updatedAt: string;
  busCount: number;
  scheduleCount: number;
};

export type OperatorFilters = {
  query?: string;
  status?: OperatorStatus;
  sortBy?: "name" | "registration_number" | "status" | "created_at";
  sortDir?: "asc" | "desc";
};

type OperatorRow = {
  id: string;
  slug: string;
  name: string;
  rating: number;
  email: string | null;
  phone: string | null;
  address: string | null;
  contact_person: string | null;
  registration_number: string | null;
  logo_url: string | null;
  status: OperatorStatus;
  created_at: string;
  updated_at: string;
  bus_count: string;
  schedule_count: string;
};

function toOperator(row: OperatorRow): Operator {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    rating: row.rating,
    email: row.email,
    phone: row.phone,
    address: row.address,
    contactPerson: row.contact_person,
    registrationNumber: row.registration_number,
    logoUrl: row.logo_url,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    busCount: Number(row.bus_count ?? 0),
    scheduleCount: Number(row.schedule_count ?? 0),
  };
}

export function listOperators(filters: OperatorFilters = {}): Operator[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(o.name) LIKE ? OR LOWER(o.registration_number) LIKE ? OR LOWER(o.contact_person) LIKE ?`,
    );
    params.push(like, like, like);
  }
  if (filters.status) {
    conditions.push("o.status = ?");
    params.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "registration_number"
      ? "o.registration_number"
      : filters.sortBy === "status"
        ? "o.status"
        : filters.sortBy === "created_at"
          ? "o.created_at"
          : "o.name";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const rows = all<OperatorRow>(
    `SELECT o.id, o.slug, o.name, o.rating, o.email, o.phone, o.address,
            o.contact_person, o.registration_number, o.logo_url, o.status,
            o.created_at, o.updated_at,
            (SELECT COUNT(*) FROM buses b WHERE b.operator_id = o.id) AS bus_count,
            (SELECT COUNT(*) FROM schedules s WHERE s.operator_id = o.id) AS schedule_count
     FROM operators o
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
    ...params,
  ).map((row) => ({ ...row }));

  return rows.map(toOperator);
}

export function getOperator(id: string): Operator | undefined {
  const row = one<OperatorRow>(
    `SELECT o.id, o.slug, o.name, o.rating, o.email, o.phone, o.address,
            o.contact_person, o.registration_number, o.logo_url, o.status,
            o.created_at, o.updated_at,
            (SELECT COUNT(*) FROM buses b WHERE b.operator_id = o.id) AS bus_count,
            (SELECT COUNT(*) FROM schedules s WHERE s.operator_id = o.id) AS schedule_count
     FROM operators o
     WHERE o.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toOperator(row);
}

export type CreateOperatorInput = {
  name: string;
  slug: string;
  rating?: number;
  email?: string;
  phone?: string;
  address?: string;
  contactPerson?: string;
  registrationNumber?: string;
  logoUrl?: string;
  status?: OperatorStatus;
};

export function createOperator(input: CreateOperatorInput): Operator {
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const slug = requiredString({ slug: input.slug }, "slug", { min: 2, max: 100 });
  const rating = input.rating ?? 0;
  const email = optionalString({ email: input.email ?? undefined }, "email", { max: 254 });
  const phone = optionalString({ phone: input.phone ?? undefined }, "phone", { max: 30 });
  const address = optionalString({ address: input.address ?? undefined }, "address", { max: 200 });
  const contactPerson = optionalString(
    { contactPerson: input.contactPerson ?? undefined },
    "contactPerson",
    { max: 100 },
  );
  const registrationNumber = optionalString(
    { registrationNumber: input.registrationNumber ?? undefined },
    "registrationNumber",
    { max: 100 },
  );
  const logoUrl = optionalString({ logoUrl: input.logoUrl ?? undefined }, "logoUrl", { max: 300 });
  const status = requiredEnum(
    { status: input.status ?? "active" },
    "status",
    ["active", "inactive"],
  );

  // Ensure slug is unique.
  const existingSlug = one<{ id: string }>("SELECT id FROM operators WHERE slug = ?", slug);
  if (existingSlug) {
    throw conflict("slug_taken", "An operator with this slug already exists.", { field: "slug" });
  }

  // Ensure registration number is unique if provided.
  if (registrationNumber) {
    const existingReg = one<{ id: string }>(
      "SELECT id FROM operators WHERE registration_number = ?",
      registrationNumber,
    );
    if (existingReg) {
      throw conflict(
        "registration_number_taken",
        "An operator with this registration number already exists.",
        { field: "registrationNumber" },
      );
    }
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO operators
       (id, slug, name, rating, email, phone, address, contact_person,
        registration_number, logo_url, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      slug,
      name,
      rating,
      email,
      phone,
      address,
      contactPerson,
      registrationNumber,
      logoUrl,
      status,
      now,
      now,
    ],
  );

  return getOperator(id) as Operator;
}

export type UpdateOperatorInput = {
  name?: string;
  rating?: number;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  contactPerson?: string | null;
  registrationNumber?: string | null;
  logoUrl?: string | null;
  status?: OperatorStatus;
};

export function updateOperator(id: string, input: UpdateOperatorInput): Operator | undefined {
  const existing = getOperator(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.rating !== undefined) {
    updates.push("rating = ?");
    params.push(Number(input.rating));
  }
  if (input.email !== undefined) {
    const email = optionalString({ email: input.email }, "email", { max: 254 });
    updates.push("email = ?");
    params.push(email);
  }
  if (input.phone !== undefined) {
    const phone = optionalString({ phone: input.phone }, "phone", { max: 30 });
    updates.push("phone = ?");
    params.push(phone);
  }
  if (input.address !== undefined) {
    const address = optionalString({ address: input.address }, "address", { max: 200 });
    updates.push("address = ?");
    params.push(address);
  }
  if (input.contactPerson !== undefined) {
    const contactPerson = optionalString(
      { contactPerson: input.contactPerson },
      "contactPerson",
      { max: 100 },
    );
    updates.push("contact_person = ?");
    params.push(contactPerson);
  }
  if (input.registrationNumber !== undefined) {
    if (input.registrationNumber) {
      const existingReg = one<{ id: string }>(
        "SELECT id FROM operators WHERE registration_number = ? AND id <> ?",
        input.registrationNumber,
        id,
      );
      if (existingReg) {
        throw conflict(
          "registration_number_taken",
          "An operator with this registration number already exists.",
          { field: "registrationNumber" },
        );
      }
    }
    updates.push("registration_number = ?");
    params.push(input.registrationNumber);
  }
  if (input.logoUrl !== undefined) {
    const logoUrl = optionalString({ logoUrl: input.logoUrl }, "logoUrl", { max: 300 });
    updates.push("logo_url = ?");
    params.push(logoUrl);
  }
  if (input.status !== undefined) {
    const status = requiredEnum(
      { status: input.status },
      "status",
      ["active", "inactive"],
    );
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE operators SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getOperator(id);
}

export function setOperatorStatus(
  id: string,
  status: OperatorStatus,
): Operator | undefined {
  return updateOperator(id, { status });
}

export function deleteOperator(id: string): void {
  const existing = getOperator(id);
  if (!existing) throw notFound("Operator not found.");

  // Prevent deletion if buses reference this operator.
  const busesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM buses WHERE operator_id = ?",
    id,
  );
  if (Number(busesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "operator_in_use",
      "Cannot delete an operator that has buses assigned. Reassign or delete the buses first.",
    );
  }

  // Prevent deletion if schedules reference this operator.
  const schedulesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE operator_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "operator_in_use",
      "Cannot delete an operator that has schedules assigned. Reassign or delete the schedules first.",
    );
  }

  run("DELETE FROM operators WHERE id = ?", id);
}

/* -------------------------------------------------------------------------- */
/*  Route domain                                                              */
/* -------------------------------------------------------------------------- */

export type RouteStatus = "active" | "inactive";

export type Route = {
  id: string;
  originId: string;
  originName: string;
  originCounty: string | null;
  originCountry: string;
  destinationId: string;
  destinationName: string;
  destinationCounty: string | null;
  destinationCountry: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
  status: RouteStatus;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type RouteFilters = {
  query?: string;
  status?: RouteStatus;
  sortBy?: "name" | "origin" | "destination" | "status" | "created_at";
  sortDir?: "asc" | "desc";
};

type RouteRow = {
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
  base_price_cents: number;
  currency: string;
  status: RouteStatus;
  created_at: string;
  updated_at: string;
  schedule_count: string;
};

function toRoute(row: RouteRow): Route {
  return {
    id: row.id,
    originId: row.origin_id,
    originName: row.origin_name,
    originCounty: row.origin_county,
    originCountry: row.origin_country,
    destinationId: row.destination_id,
    destinationName: row.destination_name,
    destinationCounty: row.destination_county,
    destinationCountry: row.destination_country,
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    basePriceCents: row.base_price_cents,
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scheduleCount: Number(row.schedule_count ?? 0),
  };
}

export function listRoutes(filters: RouteFilters = {}): Route[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(oc.name) LIKE ? OR LOWER(dc.name) LIKE ?`,
    );
    params.push(like, like);
  }
  if (filters.status) {
    conditions.push("r.status = ?");
    params.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "origin"
      ? "oc.name"
      : filters.sortBy === "destination"
        ? "dc.name"
        : filters.sortBy === "status"
          ? "r.status"
          : filters.sortBy === "created_at"
            ? "r.created_at"
            : "oc.name";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const rows = all<RouteRow>(
    `SELECT r.id, r.origin_city_id, r.destination_city_id, r.distance_km, r.duration_min,
            r.base_price_cents, r.currency, r.status, r.created_at, r.updated_at,
            oc.id AS origin_id, oc.name AS origin_name, oc.county AS origin_county, oc.country AS origin_country,
            dc.id AS destination_id, dc.name AS destination_name, dc.county AS destination_county, dc.country AS destination_country,
            (SELECT COUNT(*) FROM schedules s WHERE s.route_id = r.id) AS schedule_count
     FROM routes r
     JOIN cities oc ON oc.id = r.origin_city_id
     JOIN cities dc ON dc.id = r.destination_city_id
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
    ...params,
  );

  return rows.map(toRoute);
}

export function getRoute(id: string): Route | undefined {
  const row = one<RouteRow>(
    `SELECT r.id, r.origin_city_id, r.destination_city_id, r.distance_km, r.duration_min,
            r.base_price_cents, r.currency, r.status, r.created_at, r.updated_at,
            oc.id AS origin_id, oc.name AS origin_name, oc.county AS origin_county, oc.country AS origin_country,
            dc.id AS destination_id, dc.name AS destination_name, dc.county AS destination_county, dc.country AS destination_country,
            (SELECT COUNT(*) FROM schedules s WHERE s.route_id = r.id) AS schedule_count
     FROM routes r
     JOIN cities oc ON oc.id = r.origin_city_id
     JOIN cities dc ON dc.id = r.destination_city_id
     WHERE r.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toRoute(row);
}

export type CreateRouteInput = {
  originCityId: string;
  destinationCityId: string;
  distanceKm?: number;
  durationMin?: number;
  basePriceCents?: number;
  currency?: string;
  status?: RouteStatus;
};

export function createRoute(input: CreateRouteInput): Route {
  const originCityId = requiredString(
    { originCityId: input.originCityId },
    "originCityId",
    { min: 1, max: 100 },
  );
  const destinationCityId = requiredString(
    { destinationCityId: input.destinationCityId },
    "destinationCityId",
    { min: 1, max: 100 },
  );

  if (originCityId === destinationCityId) {
    throw badRequest("Origin and destination cities must be different.", { field: "destinationCityId" });
  }

  // Ensure origin city exists.
  const originCity = one<{ id: string }>("SELECT id FROM cities WHERE id = ?", originCityId);
  if (!originCity) throw notFound("Origin city not found.");

  // Ensure destination city exists.
  const destinationCity = one<{ id: string }>("SELECT id FROM cities WHERE id = ?", destinationCityId);
  if (!destinationCity) throw notFound("Destination city not found.");

  // Prevent duplicate routes (same origin + destination).
  const existing = one<{ id: string }>(
    "SELECT id FROM routes WHERE origin_city_id = ? AND destination_city_id = ?",
    originCityId,
    destinationCityId,
  );
  if (existing) {
    throw conflict(
      "duplicate_route",
      "A route between these cities already exists.",
      { field: "destinationCityId" },
    );
  }

  const distanceKm = optionalNumber(
    { distanceKm: input.distanceKm ?? undefined },
    "distanceKm",
    { min: 0 },
  );
  const durationMin = requiredNumber(
    { durationMin: input.durationMin ?? 0 },
    "durationMin",
    { min: 1, integer: true },
  );
  const basePriceCents = requiredNumber(
    { basePriceCents: input.basePriceCents ?? 0 },
    "basePriceCents",
    { min: 1 },
  );
  const currency = optionalString(
    { currency: input.currency ?? undefined },
    "currency",
    { max: 10 },
  ) ?? "KES";
  const status = requiredEnum(
    { status: input.status ?? "active" },
    "status",
    ["active", "inactive"],
  );

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO routes
       (id, origin_city_id, destination_city_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      originCityId,
      destinationCityId,
      distanceKm ?? null,
      durationMin,
      basePriceCents,
      currency,
      status,
      now,
      now,
    ],
  );

  return getRoute(id) as Route;
}

export type UpdateRouteInput = {
  originCityId?: string;
  destinationCityId?: string;
  distanceKm?: number | null;
  durationMin?: number;
  basePriceCents?: number | null;
  currency?: string | null;
  status?: RouteStatus;
};

export function updateRoute(id: string, input: UpdateRouteInput): Route | undefined {
  const existing = getRoute(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.originCityId !== undefined) {
    const originCityId = requiredString(
      { originCityId: input.originCityId },
      "originCityId",
      { min: 1, max: 100 },
    );
    const originCity = one<{ id: string }>("SELECT id FROM cities WHERE id = ?", originCityId);
    if (!originCity) throw notFound("Origin city not found.");
    updates.push("origin_city_id = ?");
    params.push(originCityId);
  }
  if (input.destinationCityId !== undefined) {
    const destinationCityId = requiredString(
      { destinationCityId: input.destinationCityId },
      "destinationCityId",
      { min: 1, max: 100 },
    );
    const destinationCity = one<{ id: string }>("SELECT id FROM cities WHERE id = ?", destinationCityId);
    if (!destinationCity) throw notFound("Destination city not found.");
    updates.push("destination_city_id = ?");
    params.push(destinationCityId);
  }

  // Prevent duplicate routes when origin or destination changed.
  if (input.originCityId !== undefined || input.destinationCityId !== undefined) {
    const newOrigin = input.originCityId ?? existing.originId;
    const newDestination = input.destinationCityId ?? existing.destinationId;
    if (newOrigin !== newDestination) {
      const duplicate = one<{ id: string }>(
        "SELECT id FROM routes WHERE origin_city_id = ? AND destination_city_id = ? AND id <> ?",
        newOrigin,
        newDestination,
        id,
      );
      if (duplicate) {
        throw conflict(
          "duplicate_route",
          "A route between these cities already exists.",
          { field: "destinationCityId" },
        );
      }
    } else {
      throw badRequest("Origin and destination cities must be different.", { field: "destinationCityId" });
    }
  }
  if (input.distanceKm !== undefined) {
    updates.push("distance_km = ?");
    params.push(input.distanceKm);
  }
  if (input.durationMin !== undefined) {
    const durationMin = requiredNumber(
      { durationMin: input.durationMin },
      "durationMin",
      { min: 1, integer: true },
    );
    updates.push("duration_min = ?");
    params.push(durationMin);
  }
  if (input.basePriceCents !== undefined) {
    const basePriceCents = requiredNumber(
      { basePriceCents: input.basePriceCents },
      "basePriceCents",
      { min: 1 },
    );
    updates.push("base_price_cents = ?");
    params.push(basePriceCents);
  }
  if (input.currency !== undefined) {
    const currency = optionalString({ currency: input.currency }, "currency", { max: 10 });
    updates.push("currency = ?");
    params.push(currency);
  }
  if (input.status !== undefined) {
    const status = requiredEnum(
      { status: input.status },
      "status",
      ["active", "inactive"],
    );
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE routes SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getRoute(id);
}

export function setRouteStatus(
  id: string,
  status: RouteStatus,
): Route | undefined {
  return updateRoute(id, { status });
}

export function deleteRoute(id: string): void {
  const existing = getRoute(id);
  if (!existing) throw notFound("Route not found.");

  // Prevent deletion if schedules reference this route.
  const schedulesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE route_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "route_in_use",
      "Cannot delete a route that has schedules assigned. Remove the schedule assignments first.",
    );
  }

  run("DELETE FROM routes WHERE id = ?", id);
}

/* -------------------------------------------------------------------------- */
/*  Schedule domain                                                           */
/* -------------------------------------------------------------------------- */

export type ScheduleStatus = "active" | "inactive" | "cancelled";

export type Schedule = {
  id: string;
  routeId: string;
  routeName: string;
  originId: string;
  originName: string;
  originCounty: string | null;
  originCountry: string;
  destinationId: string;
  destinationName: string;
  destinationCounty: string | null;
  destinationCountry: string;
  operatorId: string;
  operatorName: string;
  operatorSlug: string;
  operatorRating: number;
  busId: string | null;
  busRegistrationNumber: string | null;
  busName: string | null;
  departTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  totalSeats: number;
  amenities: string[];
  status: ScheduleStatus;
  createdAt: string;
  updatedAt: string;
};

export type ScheduleFilters = {
  query?: string;
  routeId?: string;
  operatorId?: string;
  busId?: string;
  status?: ScheduleStatus;
  sortBy?: "depart_time" | "route" | "operator" | "status" | "created_at";
  sortDir?: "asc" | "desc";
};

type ScheduleDetailRow = {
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
  operator_slug: string;
  operator_rating: number;
  bus_id: string | null;
  bus_registration_number: string | null;
  bus_name: string | null;
  distance_km: number | null;
  origin_id: string;
  origin_name: string;
  origin_county: string | null;
  origin_country: string;
  destination_id: string;
  destination_name: string;
  destination_county: string | null;
  destination_country: string;
  status: ScheduleStatus;
  created_at: string;
  updated_at: string;
};

function toSchedule(row: ScheduleDetailRow): Schedule {
  return {
    id: row.id,
    routeId: row.route_id,
    routeName: `${row.origin_name} → ${row.destination_name}`,
    originId: row.origin_id,
    originName: row.origin_name,
    originCounty: row.origin_county,
    originCountry: row.origin_country,
    destinationId: row.destination_id,
    destinationName: row.destination_name,
    destinationCounty: row.destination_county,
    destinationCountry: row.destination_country,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    operatorSlug: row.operator_slug,
    operatorRating: row.operator_rating,
    busId: row.bus_id,
    busRegistrationNumber: row.bus_registration_number,
    busName: row.bus_name,
    departTime: row.depart_time,
    durationMin: row.duration_min,
    priceCents: row.price_cents,
    currency: row.currency,
    busClass: row.bus_class,
    totalSeats: row.total_seats,
    amenities: parseJsonArray(row.amenities),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listSchedules(filters: ScheduleFilters = {}): Schedule[] {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(oc.name) LIKE ? OR LOWER(dc.name) LIKE ? OR LOWER(o.name) LIKE ?`,
    );
    params.push(like, like, like);
  }
  if (filters.routeId) {
    conditions.push("sch.route_id = ?");
    params.push(filters.routeId);
  }
  if (filters.operatorId) {
    conditions.push("sch.operator_id = ?");
    params.push(filters.operatorId);
  }
  if (filters.busId) {
    conditions.push("sch.bus_id = ?");
    params.push(filters.busId);
  }
  if (filters.status) {
    conditions.push("sch.status = ?");
    params.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "route"
      ? "oc.name"
      : filters.sortBy === "operator"
        ? "o.name"
        : filters.sortBy === "status"
          ? "sch.status"
          : filters.sortBy === "created_at"
            ? "sch.created_at"
            : "sch.depart_time";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const rows = all<ScheduleDetailRow>(
    `SELECT sch.id, sch.route_id, sch.operator_id, sch.depart_time,
            sch.duration_min, sch.price_cents, sch.currency, sch.bus_class,
            sch.total_seats, sch.amenities, sch.status, sch.created_at, sch.updated_at,
            o.name AS operator_name, o.slug AS operator_slug, o.rating AS operator_rating,
            b.id AS bus_id, b.registration_number AS bus_registration_number, b.name AS bus_name,
            rt.distance_km,
            oc.id AS origin_id, oc.name AS origin_name, oc.county AS origin_county, oc.country AS origin_country,
            dc.id AS destination_id, dc.name AS destination_name, dc.county AS destination_county, dc.country AS destination_country
     FROM schedules sch
     JOIN routes rt ON rt.id = sch.route_id
     JOIN operators o ON o.id = sch.operator_id
     LEFT JOIN buses b ON b.id = sch.bus_id
     JOIN cities oc ON oc.id = rt.origin_city_id
     JOIN cities dc ON dc.id = rt.destination_city_id
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
    ...params,
  );

  return rows.map(toSchedule);
}

export function getScheduleDetail(id: string): Schedule | undefined {
  const row = one<ScheduleDetailRow>(
    `SELECT sch.id, sch.route_id, sch.operator_id, sch.depart_time,
            sch.duration_min, sch.price_cents, sch.currency, sch.bus_class,
            sch.total_seats, sch.amenities, sch.status, sch.created_at, sch.updated_at,
            o.name AS operator_name, o.slug AS operator_slug, o.rating AS operator_rating,
            b.id AS bus_id, b.registration_number AS bus_registration_number, b.name AS bus_name,
            rt.distance_km,
            oc.id AS origin_id, oc.name AS origin_name, oc.county AS origin_county, oc.country AS origin_country,
            dc.id AS destination_id, dc.name AS destination_name, dc.county AS destination_county, dc.country AS destination_country
     FROM schedules sch
     JOIN routes rt ON rt.id = sch.route_id
     JOIN operators o ON o.id = sch.operator_id
     LEFT JOIN buses b ON b.id = sch.bus_id
     JOIN cities oc ON oc.id = rt.origin_city_id
     JOIN cities dc ON dc.id = rt.destination_city_id
     WHERE sch.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toSchedule(row);
}

export type CreateScheduleInput = {
  routeId: string;
  operatorId: string;
  departTime: string;
  durationMin?: number;
  priceCents?: number;
  currency?: string;
  busClass?: string;
  totalSeats?: number;
  amenities?: string[];
  busId?: string;
  status?: ScheduleStatus;
};

export function createSchedule(input: CreateScheduleInput): Schedule {
  const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
  const operatorId = requiredString(
    { operatorId: input.operatorId },
    "operatorId",
    { min: 1, max: 100 },
  );
  const departTime = requiredString({ departTime: input.departTime }, "departTime", {
    min: 5,
    max: 5,
    pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
    patternMessage: '"departTime" must be in HH:MM format.',
  });

  // Validate route exists.
  const route = one<{ id: string; status: string }>(
    "SELECT id, status FROM routes WHERE id = ?",
    routeId,
  );
  if (!route) throw notFound("Route not found.");
  if (route.status !== "active") {
    throw badRequest("Cannot create a schedule on an inactive route.", {
      field: "routeId",
    });
  }

  // Validate operator exists and is active.
  const operator = one<{ id: string; status: string }>(
    "SELECT id, status FROM operators WHERE id = ?",
    operatorId,
  );
  if (!operator) throw notFound("Operator not found.");
  if (operator.status !== "active") {
    throw badRequest("Cannot create a schedule with an inactive operator.", {
      field: "operatorId",
    });
  }

  // Validate bus if provided.
  let bus: { id: string; status: string; operator_id: string; seat_capacity: number } | undefined;
  if (input.busId) {
    bus = one<{
      id: string;
      status: string;
      operator_id: string;
      seat_capacity: number;
    }>("SELECT id, status, operator_id, seat_capacity FROM buses WHERE id = ?", input.busId);
    if (!bus) throw notFound("Bus not found.");
    if (bus.status !== "active") {
      throw badRequest("Cannot assign an inactive bus to a schedule.", { field: "busId" });
    }
    if (bus.operator_id !== operatorId) {
      throw badRequest("The selected bus does not belong to the selected operator.", {
        field: "busId",
      });
    }
  }

  // Duration: use route duration if not provided.
  const durationMin = input.durationMin ?? routeDistanceMin(routeId);
  if (!Number.isInteger(durationMin) || durationMin < 1) {
    throw badRequest('"durationMin" must be a whole number greater than 0.', {
      field: "durationMin",
    });
  }

  const priceCents = input.priceCents ?? 0;
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    throw badRequest('"priceCents" must be a non-negative whole number.', {
      field: "priceCents",
    });
  }

  const currency = optionalString({ currency: input.currency ?? undefined }, "currency", {
    max: 10,
  }) ?? "KES";

  const busClass = optionalString(
    { busClass: input.busClass ?? undefined },
    "busClass",
    { max: 50 },
  ) ?? "standard";

  const totalSeats = input.totalSeats ?? (bus?.seat_capacity ?? 0);
  if (!Number.isInteger(totalSeats) || totalSeats < 1) {
    throw badRequest('"totalSeats" must be a whole number greater than 0.', {
      field: "totalSeats",
    });
  }

  const amenities = input.amenities ?? [];
  const status = requiredEnum(
    { status: input.status ?? "active" },
    "status",
    ["active", "inactive", "cancelled"],
  );

  // Conflict detection: prevent duplicate schedule at same route+operator+depart_time.
  const existing = one<{ id: string }>(
    "SELECT id FROM schedules WHERE route_id = ? AND operator_id = ? AND depart_time = ?",
    routeId,
    operatorId,
    departTime,
  );
  if (existing) {
    throw conflict(
      "duplicate_schedule",
      "A schedule for this route and operator at this departure time already exists.",
      { field: "departTime" },
    );
  }

  // Conflict detection: prevent bus overlap (same bus, same depart_time on any route).
  if (bus) {
    const busConflict = one<{ id: string }>(
      "SELECT id FROM schedules WHERE bus_id = ? AND depart_time = ? AND status <> 'cancelled'",
      bus.id,
      departTime,
    );
    if (busConflict) {
      throw conflict(
        "bus_overlap",
        "The selected bus already has a schedule at this departure time.",
        { field: "busId" },
      );
    }
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO schedules
       (id, route_id, operator_id, depart_time, duration_min, price_cents, currency,
        bus_class, total_seats, amenities, bus_id, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      routeId,
      operatorId,
      departTime,
      durationMin,
      priceCents,
      currency,
      busClass,
      totalSeats,
      JSON.stringify(amenities),
      bus?.id ?? null,
      status,
      now,
      now,
    ],
  );

  return getScheduleDetail(id) as Schedule;
}

function routeDistanceMin(routeId: string): number {
  const row = one<{ duration_min: number }>(
    "SELECT duration_min FROM routes WHERE id = ?",
    routeId,
  );
  return row?.duration_min ?? 0;
}

export type UpdateScheduleInput = {
  routeId?: string;
  operatorId?: string;
  departTime?: string;
  durationMin?: number | null;
  priceCents?: number | null;
  currency?: string | null;
  busClass?: string | null;
  totalSeats?: number | null;
  amenities?: string[] | null;
  busId?: string | null;
  status?: ScheduleStatus;
};

export function updateSchedule(id: string, input: UpdateScheduleInput): Schedule | undefined {
  const existing = getScheduleDetail(id);
  if (!existing) return undefined;

  // Prevent modification of cancelled schedules.
  if (existing.status === "cancelled") {
    throw badRequest("Cannot modify a cancelled schedule.", { field: "id" });
  }

  const updates: string[] = [];
  const params: SqlValue[] = [];

  let newRouteId = existing.routeId;
  let newOperatorId = existing.operatorId;
  let newDepartTime = existing.departTime;
  let newBusId = existing.busId;

  if (input.routeId !== undefined) {
    const routeId = requiredString(
      { routeId: input.routeId },
      "routeId",
      { min: 1, max: 100 },
    );
    const route = one<{ id: string; status: string }>(
      "SELECT id, status FROM routes WHERE id = ?",
      routeId,
    );
    if (!route) throw notFound("Route not found.");
    if (route.status !== "active") {
      throw badRequest("Cannot assign an inactive route to a schedule.", {
        field: "routeId",
      });
    }
    updates.push("route_id = ?");
    params.push(routeId);
    newRouteId = routeId;
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString(
      { operatorId: input.operatorId },
      "operatorId",
      { min: 1, max: 100 },
    );
    const operator = one<{ id: string; status: string }>(
      "SELECT id, status FROM operators WHERE id = ?",
      operatorId,
    );
    if (!operator) throw notFound("Operator not found.");
    if (operator.status !== "active") {
      throw badRequest("Cannot assign an inactive operator to a schedule.", {
        field: "operatorId",
      });
    }
    updates.push("operator_id = ?");
    params.push(operatorId);
    newOperatorId = operatorId;
  }
  if (input.departTime !== undefined) {
    const departTime = requiredString(
      { departTime: input.departTime },
      "departTime",
      {
        min: 5,
        max: 5,
        pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
        patternMessage: '"departTime" must be in HH:MM format.',
      },
    );
    updates.push("depart_time = ?");
    params.push(departTime);
    newDepartTime = departTime;
  }
  if (input.durationMin !== null && input.durationMin !== undefined) {
    const durationMin = requiredNumber(
      { durationMin: input.durationMin },
      "durationMin",
      { min: 1, integer: true },
    );
    updates.push("duration_min = ?");
    params.push(durationMin);
  }
  if (input.priceCents !== null && input.priceCents !== undefined) {
    const priceCents = requiredNumber(
      { priceCents: input.priceCents },
      "priceCents",
      { min: 0 },
    );
    updates.push("price_cents = ?");
    params.push(priceCents);
  }
  if (input.currency !== null && input.currency !== undefined) {
    const currency = optionalString({ currency: input.currency }, "currency", {
      max: 10,
    });
    updates.push("currency = ?");
    params.push(currency);
  }
  if (input.busClass !== null && input.busClass !== undefined) {
    const busClass = optionalString({ busClass: input.busClass }, "busClass", {
      max: 50,
    });
    updates.push("bus_class = ?");
    params.push(busClass);
  }
  if (input.totalSeats !== null && input.totalSeats !== undefined) {
    const totalSeats = requiredNumber(
      { totalSeats: input.totalSeats },
      "totalSeats",
      { min: 1, integer: true },
    );
    updates.push("total_seats = ?");
    params.push(totalSeats);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.busId !== null && input.busId !== undefined) {
    if (input.busId) {
      const bus = one<{
        id: string;
        status: string;
        operator_id: string;
      }>("SELECT id, status, operator_id FROM buses WHERE id = ?", input.busId);
      if (!bus) throw notFound("Bus not found.");
      if (bus.status !== "active") {
        throw badRequest("Cannot assign an inactive bus to a schedule.", {
          field: "busId",
        });
      }
      if (bus.operator_id !== newOperatorId) {
        throw badRequest("The selected bus does not belong to the selected operator.", {
          field: "busId",
        });
      }
    }
    updates.push("bus_id = ?");
    params.push(input.busId);
    newBusId = input.busId;
  }
  if (input.status !== undefined) {
    const status = requiredEnum(
      { status: input.status },
      "status",
      ["active", "inactive", "cancelled"],
    );
    updates.push("status = ?");
    params.push(status);
  }

  // Conflict detection for route+operator+depart_time uniqueness.
  if (
    (input.routeId !== undefined || input.operatorId !== undefined || input.departTime !== undefined) &&
    !(input.routeId === undefined && input.operatorId === undefined && input.departTime === undefined)
  ) {
    const duplicate = one<{ id: string }>(
      "SELECT id FROM schedules WHERE route_id = ? AND operator_id = ? AND depart_time = ? AND id <> ?",
      newRouteId,
      newOperatorId,
      newDepartTime,
      id,
    );
    if (duplicate) {
      throw conflict(
        "duplicate_schedule",
        "A schedule for this route and operator at this departure time already exists.",
        { field: "departTime" },
      );
    }
  }

  // Bus overlap conflict detection.
  if ((input.busId !== null && input.busId !== undefined) || newBusId !== existing.busId) {
    const targetBusId = input.busId ?? existing.busId;
    if (targetBusId) {
      const busConflict = one<{ id: string }>(
        "SELECT id FROM schedules WHERE bus_id = ? AND depart_time = ? AND status <> 'cancelled' AND id <> ?",
        targetBusId,
        newDepartTime,
        id,
      );
      if (busConflict) {
        throw conflict(
          "bus_overlap",
          "The selected bus already has a schedule at this departure time.",
          { field: "busId" },
        );
      }
    }
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE schedules SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getScheduleDetail(id);
}

export function setScheduleStatus(
  id: string,
  status: ScheduleStatus,
): Schedule | undefined {
  return updateSchedule(id, { status });
}

export function deleteSchedule(id: string): void {
  const existing = getScheduleDetail(id);
  if (!existing) throw notFound("Schedule not found.");

  // Prevent deletion if bookings reference this schedule.
  const bookingsAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM booking_seats WHERE schedule_id = ?",
    id,
  );
  if (Number(bookingsAssigned?.count ?? 0) > 0) {
    throw conflict(
      "schedule_in_use",
      "Cannot delete a schedule that has bookings assigned. Cancel the schedule instead.",
    );
  }

  run("DELETE FROM schedules WHERE id = ?", id);
}

/* -------------------------------------------------------------------------- */
/*  Train domain                                                              */
/* -------------------------------------------------------------------------- */

export type TrainStatus = "active" | "inactive" | "cancelled";

export type TrainStation = {
  id: string;
  code: string;
  name: string;
  fullName: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type TrainRoute = {
  id: string;
  originId: string;
  originName: string;
  originCode: string;
  destinationId: string;
  destinationName: string;
  destinationCode: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type Train = {
  id: string;
  trainNumber: string;
  name: string;
  operatorId: string;
  operatorName: string;
  trainType: string;
  seatCapacity: number;
  amenities: string[];
  status: string;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type TrainSchedule = {
  id: string;
  routeId: string;
  routeName: string;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  operatorId: string;
  operatorName: string;
  trainId: string | null;
  trainNumber: string | null;
  trainName: string | null;
  departTime: string;
  arrivalTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  trainClass: string;
  totalSeats: number;
  amenities: string[];
  status: TrainStatus;
  createdAt: string;
  updatedAt: string;
};

export type TrainFilters = {
  query?: string;
  routeId?: string;
  operatorId?: string;
  trainId?: string;
  status?: TrainStatus;
  sortBy?: "depart_time" | "route" | "operator" | "status" | "created_at";
  sortDir?: "asc" | "desc";
};

type TrainStationRow = {
  id: string;
  code: string;
  name: string;
  full_name: string;
  status: string;
  created_at: string;
  updated_at: string;
};

function toTrainStation(row: TrainStationRow): TrainStation {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    fullName: row.full_name,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listTrainStations(): TrainStation[] {
  return all<TrainStationRow>(
    "SELECT id, code, name, full_name, status, created_at, updated_at FROM train_stations ORDER BY name",
  ).map(toTrainStation);
}

export function getTrainStation(id: string): TrainStation | undefined {
  const row = one<TrainStationRow>(
    "SELECT id, code, name, full_name, status, created_at, updated_at FROM train_stations WHERE id = ?",
    id,
  );
  if (!row) return undefined;
  return toTrainStation(row);
}

export type CreateTrainStationInput = {
  code: string;
  name: string;
  fullName: string;
  status?: string;
};

export function createTrainStation(input: CreateTrainStationInput): TrainStation {
  const code = requiredString({ code: input.code }, "code", { min: 2, max: 10 });
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const fullName = requiredString({ fullName: input.fullName }, "fullName", { min: 2, max: 200 });
  const status = requiredEnum({ status: input.status ?? "active" }, "status", ["active", "inactive"]);

  const existing = one<{ id: string }>("SELECT id FROM train_stations WHERE code = ?", code);
  if (existing) {
    throw conflict("station_code_taken", "A station with this code already exists.", { field: "code" });
  }

  const existingName = one<{ id: string }>("SELECT id FROM train_stations WHERE name = ?", name);
  if (existingName) {
    throw conflict("station_name_taken", "A station with this name already exists.", { field: "name" });
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO train_stations
       (id, code, name, full_name, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ...[id, code, name, fullName, status, now, now],
  );

  return getTrainStation(id) as TrainStation;
}

export type UpdateTrainStationInput = {
  name?: string;
  fullName?: string;
  status?: string;
};

export function updateTrainStation(id: string, input: UpdateTrainStationInput): TrainStation | undefined {
  const existing = getTrainStation(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.fullName !== undefined) {
    const fullName = requiredString({ fullName: input.fullName }, "fullName", { min: 2, max: 200 });
    updates.push("full_name = ?");
    params.push(fullName);
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE train_stations SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getTrainStation(id);
}

export function setTrainStationStatus(id: string, status: string): TrainStation | undefined {
  return updateTrainStation(id, { status });
}

export function deleteTrainStation(id: string): void {
  const existing = getTrainStation(id);
  if (!existing) throw notFound("Station not found.");

  const routesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM train_routes WHERE origin_station_id = ? OR destination_station_id = ?",
    id,
    id,
  );
  if (Number(routesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "station_in_use",
      "Cannot delete a station that is referenced by one or more routes.",
    );
  }

  run("DELETE FROM train_stations WHERE id = ?", id);
}

type TrainRouteRow = {
  id: string;
  origin_id: string;
  origin_name: string;
  origin_code: string;
  destination_id: string;
  destination_name: string;
  destination_code: string;
  distance_km: number | null;
  duration_min: number;
  base_price_cents: number;
  currency: string;
  status: string;
  created_at: string;
  updated_at: string;
  schedule_count: string;
};

function toTrainRoute(row: TrainRouteRow): TrainRoute {
  return {
    id: row.id,
    originId: row.origin_id,
    originName: row.origin_name,
    originCode: row.origin_code,
    destinationId: row.destination_id,
    destinationName: row.destination_name,
    destinationCode: row.destination_code,
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    basePriceCents: row.base_price_cents,
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scheduleCount: Number(row.schedule_count ?? 0),
  };
}

export function listTrainRoutes(): TrainRoute[] {
  const rows = all<TrainRouteRow>(
    `SELECT tr.id, tr.origin_station_id, tr.destination_station_id, tr.distance_km,
            tr.duration_min, tr.base_price_cents, tr.currency, tr.status, tr.created_at, tr.updated_at,
            os.id AS origin_id, os.name AS origin_name, os.code AS origin_code,
            ds.id AS destination_id, ds.name AS destination_name, ds.code AS destination_code,
            (SELECT COUNT(*) FROM train_schedules ts WHERE ts.train_route_id = tr.id) AS schedule_count
     FROM train_routes tr
     JOIN train_stations os ON os.id = tr.origin_station_id
     JOIN train_stations ds ON ds.id = tr.destination_station_id
     ORDER BY os.name, ds.name`,
  );

  return rows.map(toTrainRoute);
}

export function getTrainRoute(id: string): TrainRoute | undefined {
  const row = one<TrainRouteRow>(
    `SELECT tr.id, tr.origin_station_id, tr.destination_station_id, tr.distance_km,
            tr.duration_min, tr.base_price_cents, tr.currency, tr.status, tr.created_at, tr.updated_at,
            os.id AS origin_id, os.name AS origin_name, os.code AS origin_code,
            ds.id AS destination_id, ds.name AS destination_name, ds.code AS destination_code,
            (SELECT COUNT(*) FROM train_schedules ts WHERE ts.train_route_id = tr.id) AS schedule_count
     FROM train_routes tr
     JOIN train_stations os ON os.id = tr.origin_station_id
     JOIN train_stations ds ON ds.id = tr.destination_station_id
     WHERE tr.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toTrainRoute(row);
}

export type CreateTrainRouteInput = {
  originStationId: string;
  destinationStationId: string;
  distanceKm?: number;
  durationMin?: number;
  basePriceCents?: number;
  currency?: string;
  status?: string;
};

export function createTrainRoute(input: CreateTrainRouteInput): TrainRoute {
  const originStationId = requiredString(
    { originStationId: input.originStationId },
    "originStationId",
    { min: 1, max: 100 },
  );
  const destinationStationId = requiredString(
    { destinationStationId: input.destinationStationId },
    "destinationStationId",
    { min: 1, max: 100 },
  );

  if (originStationId === destinationStationId) {
    throw badRequest("Origin and destination stations must be different.", { field: "destinationStationId" });
  }

  const originStation = one<{ id: string }>("SELECT id FROM train_stations WHERE id = ?", originStationId);
  if (!originStation) throw notFound("Origin station not found.");

  const destinationStation = one<{ id: string }>("SELECT id FROM train_stations WHERE id = ?", destinationStationId);
  if (!destinationStation) throw notFound("Destination station not found.");

  const existing = one<{ id: string }>(
    "SELECT id FROM train_routes WHERE origin_station_id = ? AND destination_station_id = ?",
    originStationId,
    destinationStationId,
  );
  if (existing) {
    throw conflict("duplicate_route", "A route between these stations already exists.", { field: "destinationStationId" });
  }

  const distanceKm = optionalNumber({ distanceKm: input.distanceKm ?? undefined }, "distanceKm", { min: 0 });
  const durationMin = requiredNumber(
    { durationMin: input.durationMin ?? 0 },
    "durationMin",
    { min: 1, integer: true },
  );
  const basePriceCents = requiredNumber(
    { basePriceCents: input.basePriceCents ?? 0 },
    "basePriceCents",
    { min: 1 },
  );
  const currency = optionalString({ currency: input.currency ?? undefined }, "currency", { max: 10 }) ?? "KES";
  const status = requiredEnum({ status: input.status ?? "active" }, "status", ["active", "inactive"]);

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO train_routes
       (id, origin_station_id, destination_station_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[id, originStationId, destinationStationId, distanceKm ?? null, durationMin, basePriceCents, currency, status, now, now],
  );

  return getTrainRoute(id) as TrainRoute;
}

export type UpdateTrainRouteInput = {
  originStationId?: string;
  destinationStationId?: string;
  distanceKm?: number | null;
  durationMin?: number;
  basePriceCents?: number | null;
  currency?: string | null;
  status?: string;
};

export function updateTrainRoute(id: string, input: UpdateTrainRouteInput): TrainRoute | undefined {
  const existing = getTrainRoute(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  let newOriginId = existing.originId;
  let newDestinationId = existing.destinationId;

  if (input.originStationId !== undefined) {
    const stationId = requiredString({ originStationId: input.originStationId }, "originStationId", { min: 1, max: 100 });
    const station = one<{ id: string }>("SELECT id FROM train_stations WHERE id = ?", stationId);
    if (!station) throw notFound("Origin station not found.");
    updates.push("origin_station_id = ?");
    params.push(stationId);
    newOriginId = stationId;
  }
  if (input.destinationStationId !== undefined) {
    const stationId = requiredString({ destinationStationId: input.destinationStationId }, "destinationStationId", { min: 1, max: 100 });
    const station = one<{ id: string }>("SELECT id FROM train_stations WHERE id = ?", stationId);
    if (!station) throw notFound("Destination station not found.");
    updates.push("destination_station_id = ?");
    params.push(stationId);
    newDestinationId = stationId;
  }

  if (input.originStationId !== undefined || input.destinationStationId !== undefined) {
    if (newOriginId !== newDestinationId) {
      const duplicate = one<{ id: string }>(
        "SELECT id FROM train_routes WHERE origin_station_id = ? AND destination_station_id = ? AND id <> ?",
        newOriginId,
        newDestinationId,
        id,
      );
      if (duplicate) {
        throw conflict("duplicate_route", "A route between these stations already exists.", { field: "destinationStationId" });
      }
    } else {
      throw badRequest("Origin and destination stations must be different.", { field: "destinationStationId" });
    }
  }
  if (input.distanceKm !== undefined) {
    updates.push("distance_km = ?");
    params.push(input.distanceKm);
  }
  if (input.durationMin !== undefined) {
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", { min: 1, integer: true });
    updates.push("duration_min = ?");
    params.push(durationMin);
  }
  if (input.basePriceCents !== undefined) {
    const basePriceCents = requiredNumber({ basePriceCents: input.basePriceCents }, "basePriceCents", { min: 1 });
    updates.push("base_price_cents = ?");
    params.push(basePriceCents);
  }
  if (input.currency !== undefined) {
    const currency = optionalString({ currency: input.currency }, "currency", { max: 10 });
    updates.push("currency = ?");
    params.push(currency);
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE train_routes SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getTrainRoute(id);
}

export function setTrainRouteStatus(id: string, status: string): TrainRoute | undefined {
  return updateTrainRoute(id, { status });
}

export function deleteTrainRoute(id: string): void {
  const existing = getTrainRoute(id);
  if (!existing) throw notFound("Route not found.");

  const schedulesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM train_schedules WHERE train_route_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "route_in_use",
      "Cannot delete a route that has schedules assigned.",
    );
  }

  run("DELETE FROM train_routes WHERE id = ?", id);
}

type TrainRow = {
  id: string;
  train_number: string;
  name: string;
  operator_id: string;
  operator_name: string;
  train_type: string;
  seat_capacity: number;
  amenities: string;
  status: string;
  created_at: string;
  updated_at: string;
  schedule_count: string;
};

function toTrain(row: TrainRow): Train {
  return {
    id: row.id,
    trainNumber: row.train_number,
    name: row.name,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    trainType: row.train_type,
    seatCapacity: row.seat_capacity,
    amenities: parseJsonArray(row.amenities),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scheduleCount: Number(row.schedule_count ?? 0),
  };
}

export function listTrains(): Train[] {
  return all<TrainRow>(
    `SELECT t.id, t.train_number, t.name, t.operator_id, t.train_type,
            t.seat_capacity, t.amenities, t.status, t.created_at, t.updated_at,
            o.name AS operator_name,
            (SELECT COUNT(*) FROM train_schedules ts WHERE ts.train_id = t.id) AS schedule_count
     FROM trains t
     JOIN operators o ON o.id = t.operator_id
     ORDER BY t.train_number`,
  ).map(toTrain);
}

export function getTrain(id: string): Train | undefined {
  const row = one<TrainRow>(
    `SELECT t.id, t.train_number, t.name, t.operator_id, t.train_type,
            t.seat_capacity, t.amenities, t.status, t.created_at, t.updated_at,
            o.name AS operator_name,
            (SELECT COUNT(*) FROM train_schedules ts WHERE ts.train_id = t.id) AS schedule_count
     FROM trains t
     JOIN operators o ON o.id = t.operator_id
     WHERE t.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toTrain(row);
}

export type CreateTrainInput = {
  trainNumber: string;
  name: string;
  operatorId: string;
  trainType?: string;
  seatCapacity?: number;
  amenities?: string[];
  status?: string;
};

export function createTrain(input: CreateTrainInput): Train {
  const trainNumber = requiredString({ trainNumber: input.trainNumber }, "trainNumber", { min: 2, max: 50 });
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", { min: 1, max: 100 });
  const trainType = optionalString({ trainType: input.trainType ?? undefined }, "trainType", { max: 50 }) ?? "standard";
  const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity ?? 0 }, "seatCapacity", { min: 1, integer: true });
  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", ["active", "inactive", "maintenance"]);

  const operator = one<{ id: string }>("SELECT id FROM operators WHERE id = ?", operatorId);
  if (!operator) throw notFound("Operator not found.");

  const existing = one<{ id: string }>("SELECT id FROM trains WHERE train_number = ?", trainNumber);
  if (existing) {
    throw conflict("train_number_taken", "A train with this number already exists.", { field: "trainNumber" });
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO trains
       (id, train_number, name, operator_id, train_type, seat_capacity, amenities, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[id, trainNumber, name, operatorId, trainType, seatCapacity, JSON.stringify(amenities), status, now, now],
  );

  return getTrain(id) as Train;
}

export type UpdateTrainInput = {
  name?: string;
  operatorId?: string;
  trainType?: string | null;
  seatCapacity?: number | null;
  amenities?: string[] | null;
  status?: string;
};

export function updateTrain(id: string, input: UpdateTrainInput): Train | undefined {
  const existing = getTrain(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", { min: 1, max: 100 });
    const operator = one<{ id: string }>("SELECT id FROM operators WHERE id = ?", operatorId);
    if (!operator) throw notFound("Operator not found.");
    updates.push("operator_id = ?");
    params.push(operatorId);
  }
  if (input.trainType !== null && input.trainType !== undefined) {
    const trainType = optionalString({ trainType: input.trainType }, "trainType", { max: 50 });
    updates.push("train_type = ?");
    params.push(trainType);
  }
  if (input.seatCapacity !== null && input.seatCapacity !== undefined) {
    const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity }, "seatCapacity", { min: 1, integer: true });
    updates.push("seat_capacity = ?");
    params.push(seatCapacity);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive", "maintenance"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE trains SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getTrain(id);
}

export function setTrainStatus(id: string, status: string): Train | undefined {
  return updateTrain(id, { status });
}

export function deleteTrain(id: string): void {
  const existing = getTrain(id);
  if (!existing) throw notFound("Train not found.");

  const schedulesAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM train_schedules WHERE train_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict("train_in_use", "Cannot delete a train that has schedules assigned.");
  }

  run("DELETE FROM trains WHERE id = ?", id);
}

type TrainScheduleRow = {
  id: string;
  route_id: string;
  operator_id: string;
  operator_name: string;
  depart_time: string;
  arrival_time: string;
  duration_min: number;
  price_cents: number;
  currency: string;
  bus_class: string;
  total_seats: number;
  amenities: string;
  train_id: string | null;
  train_number: string | null;
  train_name: string | null;
  status: TrainStatus;
  created_at: string;
  updated_at: string;
  origin_id: string;
  origin_name: string;
  destination_id: string;
  destination_name: string;
};

function toTrainSchedule(row: TrainScheduleRow): TrainSchedule {
  return {
    id: row.id,
    routeId: row.route_id,
    routeName: `${row.origin_name} → ${row.destination_name}`,
    originId: row.origin_id,
    originName: row.origin_name,
    destinationId: row.destination_id,
    destinationName: row.destination_name,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    trainId: row.train_id,
    trainNumber: row.train_number,
    trainName: row.train_name,
    departTime: row.depart_time,
    arrivalTime: row.arrival_time,
    durationMin: row.duration_min,
    priceCents: row.price_cents,
    currency: row.currency,
    trainClass: row.bus_class,
    totalSeats: row.total_seats,
    amenities: parseJsonArray(row.amenities),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listTrainSchedules(filters: TrainFilters = {}): TrainSchedule[] {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(os.name) LIKE ? OR LOWER(ds.name) LIKE ? OR LOWER(o.name) LIKE ?`,
    );
    params.push(like, like, like);
  }
  if (filters.routeId) {
    conditions.push("ts.train_route_id = ?");
    params.push(filters.routeId);
  }
  if (filters.operatorId) {
    conditions.push("ts.operator_id = ?");
    params.push(filters.operatorId);
  }
  if (filters.trainId) {
    conditions.push("ts.train_id = ?");
    params.push(filters.trainId);
  }
  if (filters.status) {
    conditions.push("ts.status = ?");
    params.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "route"
      ? "os.name"
      : filters.sortBy === "operator"
        ? "o.name"
        : filters.sortBy === "status"
          ? "ts.status"
          : filters.sortBy === "created_at"
            ? "ts.created_at"
            : "ts.depart_time";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const rows = all<TrainScheduleRow>(
    `SELECT ts.id, ts.train_route_id, ts.operator_id, ts.depart_time,
            ts.arrival_time, ts.duration_min, ts.price_cents, ts.currency,
            ts.bus_class, ts.total_seats, ts.amenities, ts.status, ts.created_at, ts.updated_at,
            o.name AS operator_name,
            tr.id AS train_id, tr.train_number, tr.name AS train_name,
            os.id AS origin_id, os.name AS origin_name,
            ds.id AS destination_id, ds.name AS destination_name
     FROM train_schedules ts
     JOIN train_routes tr ON tr.id = ts.train_route_id
     JOIN operators o ON o.id = ts.operator_id
     LEFT JOIN trains t ON t.id = ts.train_id
     JOIN train_stations os ON os.id = tr.origin_station_id
     JOIN train_stations ds ON ds.id = tr.destination_station_id
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
    ...params,
  );

  return rows.map(toTrainSchedule);
}

export function getTrainSchedule(id: string): TrainSchedule | undefined {
  const row = one<TrainScheduleRow>(
    `SELECT ts.id, ts.train_route_id, ts.operator_id, ts.depart_time,
            ts.arrival_time, ts.duration_min, ts.price_cents, ts.currency,
            ts.bus_class, ts.total_seats, ts.amenities, ts.status, ts.created_at, ts.updated_at,
            o.name AS operator_name,
            tr.id AS train_id, tr.train_number, tr.name AS train_name,
            os.id AS origin_id, os.name AS origin_name,
            ds.id AS destination_id, ds.name AS destination_name
     FROM train_schedules ts
     JOIN train_routes tr ON tr.id = ts.train_route_id
     JOIN operators o ON o.id = ts.operator_id
     LEFT JOIN trains t ON t.id = ts.train_id
     JOIN train_stations os ON os.id = tr.origin_station_id
     JOIN train_stations ds ON ds.id = tr.destination_station_id
     WHERE ts.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toTrainSchedule(row);
}

export type CreateTrainScheduleInput = {
  routeId: string;
  operatorId: string;
  departTime: string;
  arrivalTime: string;
  durationMin?: number;
  priceCents?: number;
  currency?: string;
  trainClass?: string;
  totalSeats?: number;
  amenities?: string[];
  trainId?: string;
  status?: TrainStatus;
};

export function createTrainSchedule(input: CreateTrainScheduleInput): TrainSchedule {
  const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", { min: 1, max: 100 });
  const departTime = requiredString({ departTime: input.departTime }, "departTime", {
    min: 5,
    max: 5,
    pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
    patternMessage: '"departTime" must be in HH:MM format.',
  });
  const arrivalTime = requiredString({ arrivalTime: input.arrivalTime }, "arrivalTime", {
    min: 5,
    max: 5,
    pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
    patternMessage: '"arrivalTime" must be in HH:MM format.',
  });

  const route = one<{ id: string; status: string }>("SELECT id, status FROM train_routes WHERE id = ?", routeId);
  if (!route) throw notFound("Train route not found.");
  if (route.status !== "active") {
    throw badRequest("Cannot create a schedule on an inactive route.", { field: "routeId" });
  }

  const operator = one<{ id: string; status: string }>("SELECT id, status FROM operators WHERE id = ?", operatorId);
  if (!operator) throw notFound("Operator not found.");
  if (operator.status !== "active") {
    throw badRequest("Cannot create a schedule with an inactive operator.", { field: "operatorId" });
  }

  let train: { id: string; status: string; operator_id: string; seat_capacity: number } | undefined;
  if (input.trainId) {
    train = one<{ id: string; status: string; operator_id: string; seat_capacity: number }>(
      "SELECT id, status, operator_id, seat_capacity FROM trains WHERE id = ?",
      input.trainId,
    );
    if (!train) throw notFound("Train not found.");
    if (train.status !== "active") {
      throw badRequest("Cannot assign an inactive train to a schedule.", { field: "trainId" });
    }
    if (train.operator_id !== operatorId) {
      throw badRequest("The selected train does not belong to the selected operator.", { field: "trainId" });
    }
  }

  const durationMin = input.durationMin ?? 0;
  if (!Number.isInteger(durationMin) || durationMin < 1) {
    throw badRequest('"durationMin" must be a whole number greater than 0.', { field: "durationMin" });
  }

  const priceCents = input.priceCents ?? 0;
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    throw badRequest('"priceCents" must be a non-negative whole number.', { field: "priceCents" });
  }

  const currency = optionalString({ currency: input.currency ?? undefined }, "currency", { max: 10 }) ?? "KES";
  const trainClass = optionalString({ trainClass: input.trainClass ?? undefined }, "trainClass", { max: 50 }) ?? "standard";
  const totalSeats = input.totalSeats ?? (train?.seat_capacity ?? 0);
  if (!Number.isInteger(totalSeats) || totalSeats < 1) {
    throw badRequest('"totalSeats" must be a whole number greater than 0.', { field: "totalSeats" });
  }

  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", ["active", "inactive", "cancelled"]);

  const existing = one<{ id: string }>(
    "SELECT id FROM train_schedules WHERE train_route_id = ? AND operator_id = ? AND depart_time = ?",
    routeId,
    operatorId,
    departTime,
  );
  if (existing) {
    throw conflict("duplicate_schedule", "A schedule for this route and operator at this departure time already exists.", { field: "departTime" });
  }

  if (train) {
    const trainConflict = one<{ id: string }>(
      "SELECT id FROM train_schedules WHERE train_id = ? AND depart_time = ? AND status <> 'cancelled'",
      train.id,
      departTime,
    );
    if (trainConflict) {
      throw conflict("train_overlap", "The selected train already has a schedule at this departure time.", { field: "trainId" });
    }
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO train_schedules
       (id, train_route_id, operator_id, train_id, depart_time, arrival_time, duration_min, price_cents,
        currency, bus_class, total_seats, amenities, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[id, routeId, operatorId, train?.id ?? null, departTime, arrivalTime, durationMin, priceCents, currency, trainClass, totalSeats, JSON.stringify(amenities), status, now, now],
  );

  return getTrainSchedule(id) as TrainSchedule;
}

export type UpdateTrainScheduleInput = {
  routeId?: string;
  operatorId?: string;
  trainId?: string | null;
  departTime?: string;
  arrivalTime?: string;
  durationMin?: number | null;
  priceCents?: number | null;
  currency?: string | null;
  trainClass?: string | null;
  totalSeats?: number | null;
  amenities?: string[] | null;
  status?: TrainStatus;
};

export function updateTrainSchedule(id: string, input: UpdateTrainScheduleInput): TrainSchedule | undefined {
  const existing = getTrainSchedule(id);
  if (!existing) return undefined;

  if (existing.status === "cancelled") {
    throw badRequest("Cannot modify a cancelled schedule.", { field: "id" });
  }

  const updates: string[] = [];
  const params: SqlValue[] = [];

  let newRouteId = existing.routeId;
  let newOperatorId = existing.operatorId;
  let newDepartTime = existing.departTime;
  let newTrainId = existing.trainId;

  if (input.routeId !== undefined) {
    const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
    const route = one<{ id: string; status: string }>("SELECT id, status FROM train_routes WHERE id = ?", routeId);
    if (!route) throw notFound("Train route not found.");
    if (route.status !== "active") {
      throw badRequest("Cannot assign an inactive route to a schedule.", { field: "routeId" });
    }
    updates.push("train_route_id = ?");
    params.push(routeId);
    newRouteId = routeId;
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", { min: 1, max: 100 });
    const operator = one<{ id: string; status: string }>("SELECT id, status FROM operators WHERE id = ?", operatorId);
    if (!operator) throw notFound("Operator not found.");
    if (operator.status !== "active") {
      throw badRequest("Cannot assign an inactive operator to a schedule.", { field: "operatorId" });
    }
    updates.push("operator_id = ?");
    params.push(operatorId);
    newOperatorId = operatorId;
  }
  if (input.departTime !== undefined) {
    const departTime = requiredString({ departTime: input.departTime }, "departTime", {
      min: 5,
      max: 5,
      pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
      patternMessage: '"departTime" must be in HH:MM format.',
    });
    updates.push("depart_time = ?");
    params.push(departTime);
    newDepartTime = departTime;
  }
  if (input.arrivalTime !== undefined) {
    const arrivalTime = requiredString({ arrivalTime: input.arrivalTime }, "arrivalTime", {
      min: 5,
      max: 5,
      pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
      patternMessage: '"arrivalTime" must be in HH:MM format.',
    });
    updates.push("arrival_time = ?");
    params.push(arrivalTime);
  }
  if (input.durationMin !== null && input.durationMin !== undefined) {
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", { min: 1, integer: true });
    updates.push("duration_min = ?");
    params.push(durationMin);
  }
  if (input.priceCents !== null && input.priceCents !== undefined) {
    const priceCents = requiredNumber({ priceCents: input.priceCents }, "priceCents", { min: 0 });
    updates.push("price_cents = ?");
    params.push(priceCents);
  }
  if (input.currency !== null && input.currency !== undefined) {
    const currency = optionalString({ currency: input.currency }, "currency", { max: 10 });
    updates.push("currency = ?");
    params.push(currency);
  }
  if (input.trainClass !== null && input.trainClass !== undefined) {
    const trainClass = optionalString({ trainClass: input.trainClass }, "trainClass", { max: 50 });
    updates.push("bus_class = ?");
    params.push(trainClass);
  }
  if (input.totalSeats !== null && input.totalSeats !== undefined) {
    const totalSeats = requiredNumber({ totalSeats: input.totalSeats }, "totalSeats", { min: 1, integer: true });
    updates.push("total_seats = ?");
    params.push(totalSeats);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.trainId !== null && input.trainId !== undefined) {
    if (input.trainId) {
      const t = one<{ id: string; status: string; operator_id: string }>("SELECT id, status, operator_id FROM trains WHERE id = ?", input.trainId);
      if (!t) throw notFound("Train not found.");
      if (t.status !== "active") {
        throw badRequest("Cannot assign an inactive train to a schedule.", { field: "trainId" });
      }
      if (t.operator_id !== newOperatorId) {
        throw badRequest("The selected train does not belong to the selected operator.", { field: "trainId" });
      }
    }
    updates.push("train_id = ?");
    params.push(input.trainId);
    newTrainId = input.trainId;
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive", "cancelled"]);
    updates.push("status = ?");
    params.push(status);
  }

  if ((input.routeId !== undefined || input.operatorId !== undefined || input.departTime !== undefined) &&
      !(input.routeId === undefined && input.operatorId === undefined && input.departTime === undefined)) {
    const duplicate = one<{ id: string }>(
      "SELECT id FROM train_schedules WHERE train_route_id = ? AND operator_id = ? AND depart_time = ? AND id <> ?",
      newRouteId,
      newOperatorId,
      newDepartTime,
      id,
    );
    if (duplicate) {
      throw conflict("duplicate_schedule", "A schedule for this route and operator at this departure time already exists.", { field: "departTime" });
    }
  }

  if ((input.trainId !== null && input.trainId !== undefined) || newTrainId !== existing.trainId) {
    const targetTrainId = input.trainId ?? existing.trainId;
    if (targetTrainId) {
      const trainConflict = one<{ id: string }>(
        "SELECT id FROM train_schedules WHERE train_id = ? AND depart_time = ? AND status <> 'cancelled' AND id <> ?",
        targetTrainId,
        newDepartTime,
        id,
      );
      if (trainConflict) {
        throw conflict("train_overlap", "The selected train already has a schedule at this departure time.", { field: "trainId" });
      }
    }
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE train_schedules SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getTrainSchedule(id);
}

export function setTrainScheduleStatus(id: string, status: TrainStatus): TrainSchedule | undefined {
  return updateTrainSchedule(id, { status });
}

export function deleteTrainSchedule(id: string): void {
  const existing = getTrainSchedule(id);
  if (!existing) throw notFound("Schedule not found.");

  const bookingsAssigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM booking_seats WHERE schedule_id = ?",
    id,
  );
  if (Number(bookingsAssigned?.count ?? 0) > 0) {
    throw conflict(
      "schedule_in_use",
      "Cannot delete a schedule that has bookings assigned. Cancel the schedule instead.",
    );
  }

  run("DELETE FROM train_schedules WHERE id = ?", id);
}

/* -------------------------------------------------------------------------- */
/*  Bus domain                                                                */
/* -------------------------------------------------------------------------- */

export type BusStatus = "active" | "inactive" | "maintenance";

export type Bus = {
  id: string;
  registrationNumber: string;
  name: string;
  operatorId: string;
  operatorName: string;
  operatorSlug: string;
  model: string;
  busType: string;
  seatCapacity: number;
  amenities: string[];
  status: BusStatus;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type BusFilters = {
  query?: string;
  operatorId?: string;
  status?: BusStatus;
  busType?: string;
  sortBy?: "registration_number" | "name" | "status" | "created_at";
  sortDir?: "asc" | "desc";
};

type BusRow = {
  id: string;
  registration_number: string;
  name: string;
  operator_id: string;
  operator_name: string;
  operator_slug: string;
  model: string;
  bus_type: string;
  seat_capacity: number;
  amenities: string;
  status: BusStatus;
  created_at: string;
  updated_at: string;
  schedule_count: string;
};

function toBus(row: BusRow): Bus {
  return {
    id: row.id,
    registrationNumber: row.registration_number,
    name: row.name,
    operatorId: row.operator_id,
    operatorName: row.operator_name,
    operatorSlug: row.operator_slug,
    model: row.model,
    busType: row.bus_type,
    seatCapacity: row.seat_capacity,
    amenities: parseJsonArray(row.amenities),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scheduleCount: Number(row.schedule_count ?? 0),
  };
}

export function listBuses(filters: BusFilters = {}): Bus[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(
      `LOWER(b.registration_number) LIKE ? OR LOWER(b.name) LIKE ?`,
    );
    params.push(like, like);
  }
  if (filters.operatorId) {
    conditions.push("b.operator_id = ?");
    params.push(filters.operatorId);
  }
  if (filters.status) {
    conditions.push("b.status = ?");
    params.push(filters.status);
  }
  if (filters.busType) {
    conditions.push("b.bus_type = ?");
    params.push(filters.busType);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn =
    filters.sortBy === "name"
      ? "b.name"
      : filters.sortBy === "status"
        ? "b.status"
        : filters.sortBy === "created_at"
          ? "b.created_at"
          : "b.registration_number";
  const sortDir = filters.sortDir === "desc" ? "DESC" : "ASC";

  const rows = all<BusRow>(
    `SELECT b.id, b.registration_number, b.name, b.operator_id,
            o.name AS operator_name, o.slug AS operator_slug,
            b.model, b.bus_type, b.seat_capacity, b.amenities, b.status,
            b.created_at, b.updated_at,
            (SELECT COUNT(*) FROM schedules s WHERE s.bus_id = b.id) AS schedule_count
     FROM buses b
     JOIN operators o ON o.id = b.operator_id
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
    ...params,
  );

  return rows.map(toBus);
}

export function getBus(id: string): Bus | undefined {
  const row = one<BusRow>(
    `SELECT b.id, b.registration_number, b.name, b.operator_id,
            o.name AS operator_name, o.slug AS operator_slug,
            b.model, b.bus_type, b.seat_capacity, b.amenities, b.status,
            b.created_at, b.updated_at,
            (SELECT COUNT(*) FROM schedules s WHERE s.bus_id = b.id) AS schedule_count
     FROM buses b
     JOIN operators o ON o.id = b.operator_id
     WHERE b.id = ?`,
    id,
  );
  if (!row) return undefined;
  return toBus(row);
}

export type CreateBusInput = {
  registrationNumber: string;
  name: string;
  operatorId: string;
  model?: string;
  busType?: string;
  seatCapacity?: number;
  amenities?: string[];
  status?: BusStatus;
};

export function createBus(input: CreateBusInput): Bus {
  const registrationNumber = requiredString(
    { registrationNumber: input.registrationNumber },
    "registrationNumber",
    { min: 2, max: 50 },
  );
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const operatorId = requiredString(
    { operatorId: input.operatorId },
    "operatorId",
    { min: 1, max: 100 },
  );
  const model = optionalString({ model: input.model ?? undefined }, "model", {
    max: 100,
  }) ?? "";
  const busType = requiredEnum(
    { busType: input.busType ?? "standard" },
    "busType",
    ["standard", "luxury", "vip", "economy"],
  );
  const seatCapacity = requiredNumber(
    { seatCapacity: input.seatCapacity ?? 0 },
    "seatCapacity",
    { min: 1, max: 100, integer: true },
  );
  const amenities = input.amenities ?? [];
  const status = requiredEnum(
    { status: input.status ?? "active" },
    "status",
    ["active", "inactive", "maintenance"],
  );

  // Ensure the operator exists.
  const operator = one<{ id: string; name: string }>(
    "SELECT id, name FROM operators WHERE id = ?",
    operatorId,
  );
  if (!operator) throw notFound("Operator not found.");

  // Ensure the registration number is unique.
  const existing = one<{ id: string }>(
    "SELECT id FROM buses WHERE registration_number = ?",
    registrationNumber,
  );
  if (existing) {
    throw conflict("registration_number_taken", "A bus with this registration number already exists.", {
      field: "registrationNumber",
    });
  }

  const now = new Date().toISOString();
  const id = newId();
  run(
    `INSERT INTO buses
       (id, registration_number, name, operator_id, model, bus_type, seat_capacity, amenities, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      registrationNumber,
      name,
      operatorId,
      model,
      busType,
      seatCapacity,
      JSON.stringify(amenities),
      status,
      now,
      now,
    ],
  );

  return getBus(id) as Bus;
}

export type UpdateBusInput = {
  name?: string;
  operatorId?: string;
  model?: string;
  busType?: string;
  seatCapacity?: number;
  amenities?: string[];
  status?: BusStatus;
};

export function updateBus(id: string, input: UpdateBusInput): Bus | undefined {
  const existing = getBus(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString(
      { operatorId: input.operatorId },
      "operatorId",
      { min: 1, max: 100 },
    );
    const operator = one<{ id: string }>(
      "SELECT id FROM operators WHERE id = ?",
      operatorId,
    );
    if (!operator) throw notFound("Operator not found.");
    updates.push("operator_id = ?");
    params.push(operatorId);
  }
  if (input.model !== undefined) {
    updates.push("model = ?");
    params.push(input.model);
  }
  if (input.busType !== undefined) {
    const busType = requiredEnum(
      { busType: input.busType },
      "busType",
      ["standard", "luxury", "vip", "economy"],
    );
    updates.push("bus_type = ?");
    params.push(busType);
  }
  if (input.seatCapacity !== undefined) {
    const seatCapacity = requiredNumber(
      { seatCapacity: input.seatCapacity },
      "seatCapacity",
      { min: 1, max: 100, integer: true },
    );
    updates.push("seat_capacity = ?");
    params.push(seatCapacity);
  }
  if (input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.status !== undefined) {
    const status = requiredEnum(
      { status: input.status },
      "status",
      ["active", "inactive", "maintenance"],
    );
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  run(
    `UPDATE buses SET ${updates.join(", ")} WHERE id = ?`,
    ...params,
  );

  return getBus(id);
}

export function setBusStatus(
  id: string,
  status: BusStatus,
): Bus | undefined {
  return updateBus(id, { status });
}

export function deleteBus(id: string): void {
  const existing = getBus(id);
  if (!existing) throw notFound("Bus not found.");

  // Prevent deletion if schedules reference this bus.
  const assigned = one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE bus_id = ?",
    id,
  );
  if (Number(assigned?.count ?? 0) > 0) {
    throw conflict(
      "bus_in_use",
      "Cannot delete a bus that is assigned to one or more schedules. Remove the schedule assignments first.",
    );
  }

  run("DELETE FROM buses WHERE id = ?", id);
}
