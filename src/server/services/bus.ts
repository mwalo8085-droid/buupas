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

// A trip is visible to customers (and can be booked) only while the trip, its route and its
// transport company are all active. Admins switch these off to take a trip off sale.
const PUBLICLY_BOOKABLE = `sch.status = 'active' AND rt.status = 'active' AND o.status = 'active'`;

export async function resolveCity(input: string): Promise<CityRow | undefined> {
  const term = input.split(",")[0]?.trim().toLowerCase();
  if (!term) return undefined;
  return await one<CityRow>(
    "SELECT id, name, county, country FROM cities WHERE lower(id) = ? OR lower(name) = ?",
    term,
    term,
  );
}

export async function listCities(query: string, limit = 20): Promise<CityRow[]> {
  const term = query.trim().toLowerCase();
  if (!term) {
    return await all<CityRow>(
      "SELECT id, name, county, country FROM cities ORDER BY name LIMIT ?",
      Math.min(Math.max(limit, 1), 50),
    );
  }

  const like = `%${term}%`;
  return await all<CityRow>(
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

export async function searchRoutes(input: { origin?: string; destination?: string }): Promise<
  {
    id: string;
    origin: CityRow;
    destination: CityRow;
    distanceKm: number | null;
    durationMin: number;
    fromPriceCents: number | null;
    currency: string;
  }[]
> {
  const origin = input.origin ? await resolveCity(input.origin) : undefined;
  const destination = input.destination ? await resolveCity(input.destination) : undefined;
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
  conditions.push("r.status = 'active'");
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await all<{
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
            (SELECT MIN(s.price_cents) FROM schedules s WHERE s.route_id = r.id AND s.status = 'active') AS from_price_cents,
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
    operator: {
      id: row.operator_id,
      name: row.operator_name,
      rating: row.operator_rating,
      logoUrl: row.operator_logo_url,
    },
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

export async function searchTrips(input: {
  from: string;
  to: string;
  date: string;
  passengers: number;
}): Promise<{
  from: CityRow | null;
  to: CityRow | null;
  travelDate: string;
  passengers: number;
  trips: Trip[];
}> {
  const travelDate = requireTravelDate(input.date);
  if (!Number.isInteger(input.passengers) || input.passengers < 1 || input.passengers > 6) {
    throw badRequest('"passengers" must be a whole number between 1 and 6.', {
      field: "passengers",
    });
  }

  const from = await resolveCity(input.from);
  const to = await resolveCity(input.to);
  if (!from || !to) {
    return {
      from: from ?? null,
      to: to ?? null,
      travelDate,
      passengers: input.passengers,
      trips: [],
    };
  }

  await expireStaleBookings();

  const rows = await all<TripRow>(
    `${TRIP_SELECT}
     WHERE rt.origin_city_id = ? AND rt.destination_city_id = ?
       AND ${PUBLICLY_BOOKABLE}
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

export async function getTrip(
  scheduleId: string,
  date: string,
): Promise<Trip & { bookedSeats: number[] }> {
  const travelDate = requireTravelDate(date);
  await expireStaleBookings();

  const row = await one<TripRow>(
    `${TRIP_SELECT} WHERE sch.id = ? AND ${PUBLICLY_BOOKABLE}`,
    travelDate,
    scheduleId,
  );
  if (!row) throw notFound("That bus trip does not exist.");

  const booked = await all<{ seat_number: number }>(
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

export async function getSchedule(scheduleId: string): Promise<ScheduleRow | undefined> {
  return await one<ScheduleRow>(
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
     WHERE sch.id = ? AND ${PUBLICLY_BOOKABLE}`,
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

export async function listOperators(filters: OperatorFilters = {}): Promise<Operator[]> {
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

  const rows = (
    await all<OperatorRow>(
      `SELECT o.id, o.slug, o.name, o.rating, o.email, o.phone, o.address,
            o.contact_person, o.registration_number, o.logo_url, o.status,
            o.created_at, o.updated_at,
            (SELECT COUNT(*) FROM buses b WHERE b.operator_id = o.id) AS bus_count,
            (SELECT COUNT(*) FROM schedules s WHERE s.operator_id = o.id) AS schedule_count
     FROM operators o
     ${where}
     ORDER BY ${sortColumn} ${sortDir}`,
      ...params,
    )
  ).map((row) => ({ ...row }));

  return rows.map(toOperator);
}

export async function getOperator(id: string): Promise<Operator | undefined> {
  const row = await one<OperatorRow>(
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

export async function createOperator(input: CreateOperatorInput): Promise<Operator> {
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
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
  ]);

  // Ensure slug is unique.
  const existingSlug = await one<{ id: string }>("SELECT id FROM operators WHERE slug = ?", slug);
  if (existingSlug) {
    throw conflict("slug_taken", "An operator with this slug already exists.", { field: "slug" });
  }

  // Ensure registration number is unique if provided.
  if (registrationNumber) {
    const existingReg = await one<{ id: string }>(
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
  await run(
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

  return (await getOperator(id)) as Operator;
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

export async function updateOperator(
  id: string,
  input: UpdateOperatorInput,
): Promise<Operator | undefined> {
  const existing = await getOperator(id);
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
    const contactPerson = optionalString({ contactPerson: input.contactPerson }, "contactPerson", {
      max: 100,
    });
    updates.push("contact_person = ?");
    params.push(contactPerson);
  }
  if (input.registrationNumber !== undefined) {
    if (input.registrationNumber) {
      const existingReg = await one<{ id: string }>(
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
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE operators SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getOperator(id);
}

export async function setOperatorStatus(
  id: string,
  status: OperatorStatus,
): Promise<Operator | undefined> {
  return await updateOperator(id, { status });
}

export async function deleteOperator(id: string): Promise<void> {
  const existing = await getOperator(id);
  if (!existing) throw notFound("Operator not found.");

  // Prevent deletion if buses reference this operator.
  const busesAssigned = await one<{ count: string }>(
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
  const schedulesAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE operator_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "operator_in_use",
      "Cannot delete an operator that has schedules assigned. Reassign or delete the schedules first.",
    );
  }

  await run("DELETE FROM operators WHERE id = ?", id);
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

export async function listRoutes(filters: RouteFilters = {}): Promise<Route[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(`LOWER(oc.name) LIKE ? OR LOWER(dc.name) LIKE ?`);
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

  const rows = await all<RouteRow>(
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

export async function getRoute(id: string): Promise<Route | undefined> {
  const row = await one<RouteRow>(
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

export async function createRoute(input: CreateRouteInput): Promise<Route> {
  const originCityId = requiredString({ originCityId: input.originCityId }, "originCityId", {
    min: 1,
    max: 100,
  });
  const destinationCityId = requiredString(
    { destinationCityId: input.destinationCityId },
    "destinationCityId",
    { min: 1, max: 100 },
  );

  if (originCityId === destinationCityId) {
    throw badRequest("Origin and destination cities must be different.", {
      field: "destinationCityId",
    });
  }

  // Ensure origin city exists.
  const originCity = await one<{ id: string }>("SELECT id FROM cities WHERE id = ?", originCityId);
  if (!originCity) throw notFound("Origin city not found.");

  // Ensure destination city exists.
  const destinationCity = await one<{ id: string }>(
    "SELECT id FROM cities WHERE id = ?",
    destinationCityId,
  );
  if (!destinationCity) throw notFound("Destination city not found.");

  // Prevent duplicate routes (same origin + destination).
  const existing = await one<{ id: string }>(
    "SELECT id FROM routes WHERE origin_city_id = ? AND destination_city_id = ?",
    originCityId,
    destinationCityId,
  );
  if (existing) {
    throw conflict("duplicate_route", "A route between these cities already exists.", {
      field: "destinationCityId",
    });
  }

  const distanceKm = optionalNumber({ distanceKm: input.distanceKm ?? undefined }, "distanceKm", {
    min: 0,
  });
  const durationMin = requiredNumber({ durationMin: input.durationMin ?? 0 }, "durationMin", {
    min: 1,
    integer: true,
  });
  const basePriceCents = requiredNumber(
    { basePriceCents: input.basePriceCents ?? 0 },
    "basePriceCents",
    { min: 1 },
  );
  const currency =
    optionalString({ currency: input.currency ?? undefined }, "currency", { max: 10 }) ?? "KES";
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
  ]);

  const now = new Date().toISOString();
  const id = newId();
  await run(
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

  return (await getRoute(id)) as Route;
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

export async function updateRoute(id: string, input: UpdateRouteInput): Promise<Route | undefined> {
  const existing = await getRoute(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.originCityId !== undefined) {
    const originCityId = requiredString({ originCityId: input.originCityId }, "originCityId", {
      min: 1,
      max: 100,
    });
    const originCity = await one<{ id: string }>(
      "SELECT id FROM cities WHERE id = ?",
      originCityId,
    );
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
    const destinationCity = await one<{ id: string }>(
      "SELECT id FROM cities WHERE id = ?",
      destinationCityId,
    );
    if (!destinationCity) throw notFound("Destination city not found.");
    updates.push("destination_city_id = ?");
    params.push(destinationCityId);
  }

  // Prevent duplicate routes when origin or destination changed.
  if (input.originCityId !== undefined || input.destinationCityId !== undefined) {
    const newOrigin = input.originCityId ?? existing.originId;
    const newDestination = input.destinationCityId ?? existing.destinationId;
    if (newOrigin !== newDestination) {
      const duplicate = await one<{ id: string }>(
        "SELECT id FROM routes WHERE origin_city_id = ? AND destination_city_id = ? AND id <> ?",
        newOrigin,
        newDestination,
        id,
      );
      if (duplicate) {
        throw conflict("duplicate_route", "A route between these cities already exists.", {
          field: "destinationCityId",
        });
      }
    } else {
      throw badRequest("Origin and destination cities must be different.", {
        field: "destinationCityId",
      });
    }
  }
  if (input.distanceKm !== undefined) {
    updates.push("distance_km = ?");
    params.push(input.distanceKm);
  }
  if (input.durationMin !== undefined) {
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", {
      min: 1,
      integer: true,
    });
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
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE routes SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getRoute(id);
}

export async function setRouteStatus(id: string, status: RouteStatus): Promise<Route | undefined> {
  return await updateRoute(id, { status });
}

export async function deleteRoute(id: string): Promise<void> {
  const existing = await getRoute(id);
  if (!existing) throw notFound("Route not found.");

  // Prevent deletion if schedules reference this route.
  const schedulesAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE route_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict(
      "route_in_use",
      "Cannot delete a route that has schedules assigned. Remove the schedule assignments first.",
    );
  }

  await run("DELETE FROM routes WHERE id = ?", id);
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

export async function listSchedules(filters: ScheduleFilters = {}): Promise<Schedule[]> {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(`LOWER(oc.name) LIKE ? OR LOWER(dc.name) LIKE ? OR LOWER(o.name) LIKE ?`);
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

  const rows = await all<ScheduleDetailRow>(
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

export async function getScheduleDetail(id: string): Promise<Schedule | undefined> {
  const row = await one<ScheduleDetailRow>(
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

export async function createSchedule(input: CreateScheduleInput): Promise<Schedule> {
  const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
    min: 1,
    max: 100,
  });
  const departTime = requiredString({ departTime: input.departTime }, "departTime", {
    min: 5,
    max: 5,
    pattern: /^([0-1]\d|2[0-3]):[0-5]\d$/,
    patternMessage: '"departTime" must be in HH:MM format.',
  });

  // Validate route exists.
  const route = await one<{ id: string; status: string }>(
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
  const operator = await one<{ id: string; status: string }>(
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
    bus = await one<{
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
  const durationMin = input.durationMin ?? (await routeDistanceMin(routeId));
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

  const currency =
    optionalString({ currency: input.currency ?? undefined }, "currency", {
      max: 10,
    }) ?? "KES";

  const busClass =
    optionalString({ busClass: input.busClass ?? undefined }, "busClass", { max: 50 }) ??
    "standard";

  const totalSeats = input.totalSeats ?? bus?.seat_capacity ?? 0;
  if (!Number.isInteger(totalSeats) || totalSeats < 1) {
    throw badRequest('"totalSeats" must be a whole number greater than 0.', {
      field: "totalSeats",
    });
  }

  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
    "cancelled",
  ]);

  // Conflict detection: prevent duplicate schedule at same route+operator+depart_time.
  const existing = await one<{ id: string }>(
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
    const busConflict = await one<{ id: string }>(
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
  await run(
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

  return (await getScheduleDetail(id)) as Schedule;
}

async function routeDistanceMin(routeId: string): Promise<number> {
  const row = await one<{ duration_min: number }>(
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

export async function updateSchedule(
  id: string,
  input: UpdateScheduleInput,
): Promise<Schedule | undefined> {
  const existing = await getScheduleDetail(id);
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
    const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
    const route = await one<{ id: string; status: string }>(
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
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
      min: 1,
      max: 100,
    });
    const operator = await one<{ id: string; status: string }>(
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
  if (input.durationMin !== null && input.durationMin !== undefined) {
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", {
      min: 1,
      integer: true,
    });
    updates.push("duration_min = ?");
    params.push(durationMin);
  }
  if (input.priceCents !== null && input.priceCents !== undefined) {
    const priceCents = requiredNumber({ priceCents: input.priceCents }, "priceCents", { min: 0 });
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
    const totalSeats = requiredNumber({ totalSeats: input.totalSeats }, "totalSeats", {
      min: 1,
      integer: true,
    });
    updates.push("total_seats = ?");
    params.push(totalSeats);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.busId !== null && input.busId !== undefined) {
    if (input.busId) {
      const bus = await one<{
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
    const status = requiredEnum({ status: input.status }, "status", [
      "active",
      "inactive",
      "cancelled",
    ]);
    updates.push("status = ?");
    params.push(status);
  }

  // Conflict detection for route+operator+depart_time uniqueness.
  if (
    (input.routeId !== undefined ||
      input.operatorId !== undefined ||
      input.departTime !== undefined) &&
    !(
      input.routeId === undefined &&
      input.operatorId === undefined &&
      input.departTime === undefined
    )
  ) {
    const duplicate = await one<{ id: string }>(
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
      const busConflict = await one<{ id: string }>(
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

  await run(`UPDATE schedules SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getScheduleDetail(id);
}

export async function setScheduleStatus(
  id: string,
  status: ScheduleStatus,
): Promise<Schedule | undefined> {
  return await updateSchedule(id, { status });
}

export async function deleteSchedule(id: string): Promise<void> {
  const existing = await getScheduleDetail(id);
  if (!existing) throw notFound("Schedule not found.");

  // Prevent deletion if bookings reference this schedule.
  const bookingsAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM booking_seats WHERE schedule_id = ?",
    id,
  );
  if (Number(bookingsAssigned?.count ?? 0) > 0) {
    throw conflict(
      "schedule_in_use",
      "Cannot delete a schedule that has bookings assigned. Cancel the schedule instead.",
    );
  }

  await run("DELETE FROM schedules WHERE id = ?", id);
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

export async function listTrainStations(): Promise<TrainStation[]> {
  return (
    await all<TrainStationRow>(
      "SELECT id, code, name, full_name, status, created_at, updated_at FROM train_stations ORDER BY name",
    )
  ).map(toTrainStation);
}

export async function getTrainStation(id: string): Promise<TrainStation | undefined> {
  const row = await one<TrainStationRow>(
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

export async function createTrainStation(input: CreateTrainStationInput): Promise<TrainStation> {
  const code = requiredString({ code: input.code }, "code", { min: 2, max: 10 });
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const fullName = requiredString({ fullName: input.fullName }, "fullName", { min: 2, max: 200 });
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
  ]);

  const existing = await one<{ id: string }>("SELECT id FROM train_stations WHERE code = ?", code);
  if (existing) {
    throw conflict("station_code_taken", "A station with this code already exists.", {
      field: "code",
    });
  }

  const existingName = await one<{ id: string }>(
    "SELECT id FROM train_stations WHERE name = ?",
    name,
  );
  if (existingName) {
    throw conflict("station_name_taken", "A station with this name already exists.", {
      field: "name",
    });
  }

  const now = new Date().toISOString();
  const id = newId();
  await run(
    `INSERT INTO train_stations
       (id, code, name, full_name, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ...[id, code, name, fullName, status, now, now],
  );

  return (await getTrainStation(id)) as TrainStation;
}

export type UpdateTrainStationInput = {
  name?: string;
  fullName?: string;
  status?: string;
};

export async function updateTrainStation(
  id: string,
  input: UpdateTrainStationInput,
): Promise<TrainStation | undefined> {
  const existing = await getTrainStation(id);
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

  await run(`UPDATE train_stations SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getTrainStation(id);
}

export async function setTrainStationStatus(
  id: string,
  status: string,
): Promise<TrainStation | undefined> {
  return await updateTrainStation(id, { status });
}

export async function deleteTrainStation(id: string): Promise<void> {
  const existing = await getTrainStation(id);
  if (!existing) throw notFound("Station not found.");

  const routesAssigned = await one<{ count: string }>(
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

  await run("DELETE FROM train_stations WHERE id = ?", id);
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

export async function listTrainRoutes(): Promise<TrainRoute[]> {
  const rows = await all<TrainRouteRow>(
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

export async function getTrainRoute(id: string): Promise<TrainRoute | undefined> {
  const row = await one<TrainRouteRow>(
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

export async function createTrainRoute(input: CreateTrainRouteInput): Promise<TrainRoute> {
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
    throw badRequest("Origin and destination stations must be different.", {
      field: "destinationStationId",
    });
  }

  const originStation = await one<{ id: string }>(
    "SELECT id FROM train_stations WHERE id = ?",
    originStationId,
  );
  if (!originStation) throw notFound("Origin station not found.");

  const destinationStation = await one<{ id: string }>(
    "SELECT id FROM train_stations WHERE id = ?",
    destinationStationId,
  );
  if (!destinationStation) throw notFound("Destination station not found.");

  const existing = await one<{ id: string }>(
    "SELECT id FROM train_routes WHERE origin_station_id = ? AND destination_station_id = ?",
    originStationId,
    destinationStationId,
  );
  if (existing) {
    throw conflict("duplicate_route", "A route between these stations already exists.", {
      field: "destinationStationId",
    });
  }

  const distanceKm = optionalNumber({ distanceKm: input.distanceKm ?? undefined }, "distanceKm", {
    min: 0,
  });
  const durationMin = requiredNumber({ durationMin: input.durationMin ?? 0 }, "durationMin", {
    min: 1,
    integer: true,
  });
  const basePriceCents = requiredNumber(
    { basePriceCents: input.basePriceCents ?? 0 },
    "basePriceCents",
    { min: 1 },
  );
  const currency =
    optionalString({ currency: input.currency ?? undefined }, "currency", { max: 10 }) ?? "KES";
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
  ]);

  const now = new Date().toISOString();
  const id = newId();
  await run(
    `INSERT INTO train_routes
       (id, origin_station_id, destination_station_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      originStationId,
      destinationStationId,
      distanceKm ?? null,
      durationMin,
      basePriceCents,
      currency,
      status,
      now,
      now,
    ],
  );

  return (await getTrainRoute(id)) as TrainRoute;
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

export async function updateTrainRoute(
  id: string,
  input: UpdateTrainRouteInput,
): Promise<TrainRoute | undefined> {
  const existing = await getTrainRoute(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  let newOriginId = existing.originId;
  let newDestinationId = existing.destinationId;

  if (input.originStationId !== undefined) {
    const stationId = requiredString(
      { originStationId: input.originStationId },
      "originStationId",
      { min: 1, max: 100 },
    );
    const station = await one<{ id: string }>(
      "SELECT id FROM train_stations WHERE id = ?",
      stationId,
    );
    if (!station) throw notFound("Origin station not found.");
    updates.push("origin_station_id = ?");
    params.push(stationId);
    newOriginId = stationId;
  }
  if (input.destinationStationId !== undefined) {
    const stationId = requiredString(
      { destinationStationId: input.destinationStationId },
      "destinationStationId",
      { min: 1, max: 100 },
    );
    const station = await one<{ id: string }>(
      "SELECT id FROM train_stations WHERE id = ?",
      stationId,
    );
    if (!station) throw notFound("Destination station not found.");
    updates.push("destination_station_id = ?");
    params.push(stationId);
    newDestinationId = stationId;
  }

  if (input.originStationId !== undefined || input.destinationStationId !== undefined) {
    if (newOriginId !== newDestinationId) {
      const duplicate = await one<{ id: string }>(
        "SELECT id FROM train_routes WHERE origin_station_id = ? AND destination_station_id = ? AND id <> ?",
        newOriginId,
        newDestinationId,
        id,
      );
      if (duplicate) {
        throw conflict("duplicate_route", "A route between these stations already exists.", {
          field: "destinationStationId",
        });
      }
    } else {
      throw badRequest("Origin and destination stations must be different.", {
        field: "destinationStationId",
      });
    }
  }
  if (input.distanceKm !== undefined) {
    updates.push("distance_km = ?");
    params.push(input.distanceKm);
  }
  if (input.durationMin !== undefined) {
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", {
      min: 1,
      integer: true,
    });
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
    const status = requiredEnum({ status: input.status }, "status", ["active", "inactive"]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE train_routes SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getTrainRoute(id);
}

export async function setTrainRouteStatus(
  id: string,
  status: string,
): Promise<TrainRoute | undefined> {
  return await updateTrainRoute(id, { status });
}

export async function deleteTrainRoute(id: string): Promise<void> {
  const existing = await getTrainRoute(id);
  if (!existing) throw notFound("Route not found.");

  const schedulesAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM train_schedules WHERE train_route_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict("route_in_use", "Cannot delete a route that has schedules assigned.");
  }

  await run("DELETE FROM train_routes WHERE id = ?", id);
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

export async function listTrains(): Promise<Train[]> {
  return (
    await all<TrainRow>(
      `SELECT t.id, t.train_number, t.name, t.operator_id, t.train_type,
            t.seat_capacity, t.amenities, t.status, t.created_at, t.updated_at,
            o.name AS operator_name,
            (SELECT COUNT(*) FROM train_schedules ts WHERE ts.train_id = t.id) AS schedule_count
     FROM trains t
     JOIN operators o ON o.id = t.operator_id
     ORDER BY t.train_number`,
    )
  ).map(toTrain);
}

export async function getTrain(id: string): Promise<Train | undefined> {
  const row = await one<TrainRow>(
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

export async function createTrain(input: CreateTrainInput): Promise<Train> {
  const trainNumber = requiredString({ trainNumber: input.trainNumber }, "trainNumber", {
    min: 2,
    max: 50,
  });
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
    min: 1,
    max: 100,
  });
  const trainType =
    optionalString({ trainType: input.trainType ?? undefined }, "trainType", { max: 50 }) ??
    "standard";
  const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity ?? 0 }, "seatCapacity", {
    min: 1,
    integer: true,
  });
  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
    "maintenance",
  ]);

  const operator = await one<{ id: string }>("SELECT id FROM operators WHERE id = ?", operatorId);
  if (!operator) throw notFound("Operator not found.");

  const existing = await one<{ id: string }>(
    "SELECT id FROM trains WHERE train_number = ?",
    trainNumber,
  );
  if (existing) {
    throw conflict("train_number_taken", "A train with this number already exists.", {
      field: "trainNumber",
    });
  }

  const now = new Date().toISOString();
  const id = newId();
  await run(
    `INSERT INTO trains
       (id, train_number, name, operator_id, train_type, seat_capacity, amenities, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      trainNumber,
      name,
      operatorId,
      trainType,
      seatCapacity,
      JSON.stringify(amenities),
      status,
      now,
      now,
    ],
  );

  return (await getTrain(id)) as Train;
}

export type UpdateTrainInput = {
  name?: string;
  operatorId?: string;
  trainType?: string | null;
  seatCapacity?: number | null;
  amenities?: string[] | null;
  status?: string;
};

export async function updateTrain(id: string, input: UpdateTrainInput): Promise<Train | undefined> {
  const existing = await getTrain(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
      min: 1,
      max: 100,
    });
    const operator = await one<{ id: string }>("SELECT id FROM operators WHERE id = ?", operatorId);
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
    const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity }, "seatCapacity", {
      min: 1,
      integer: true,
    });
    updates.push("seat_capacity = ?");
    params.push(seatCapacity);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", [
      "active",
      "inactive",
      "maintenance",
    ]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE trains SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getTrain(id);
}

export async function setTrainStatus(id: string, status: string): Promise<Train | undefined> {
  return await updateTrain(id, { status });
}

export async function deleteTrain(id: string): Promise<void> {
  const existing = await getTrain(id);
  if (!existing) throw notFound("Train not found.");

  const schedulesAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM train_schedules WHERE train_id = ?",
    id,
  );
  if (Number(schedulesAssigned?.count ?? 0) > 0) {
    throw conflict("train_in_use", "Cannot delete a train that has schedules assigned.");
  }

  await run("DELETE FROM trains WHERE id = ?", id);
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

export async function listTrainSchedules(filters: TrainFilters = {}): Promise<TrainSchedule[]> {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(`LOWER(os.name) LIKE ? OR LOWER(ds.name) LIKE ? OR LOWER(o.name) LIKE ?`);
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

  const rows = await all<TrainScheduleRow>(
    `SELECT ts.id, ts.train_route_id, ts.operator_id, ts.depart_time,
            ts.arrival_time, ts.duration_min, ts.price_cents, ts.currency,
            ts.train_class AS bus_class, ts.total_seats, ts.amenities, ts.status, ts.created_at, ts.updated_at,
            o.name AS operator_name,
            t.id AS train_id, t.train_number, t.name AS train_name,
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

export async function getTrainSchedule(id: string): Promise<TrainSchedule | undefined> {
  const row = await one<TrainScheduleRow>(
    `SELECT ts.id, ts.train_route_id, ts.operator_id, ts.depart_time,
            ts.arrival_time, ts.duration_min, ts.price_cents, ts.currency,
            ts.train_class AS bus_class, ts.total_seats, ts.amenities, ts.status, ts.created_at, ts.updated_at,
            o.name AS operator_name,
            t.id AS train_id, t.train_number, t.name AS train_name,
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

export async function createTrainSchedule(input: CreateTrainScheduleInput): Promise<TrainSchedule> {
  const routeId = requiredString({ routeId: input.routeId }, "routeId", { min: 1, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
    min: 1,
    max: 100,
  });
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

  const route = await one<{ id: string; status: string }>(
    "SELECT id, status FROM train_routes WHERE id = ?",
    routeId,
  );
  if (!route) throw notFound("Train route not found.");
  if (route.status !== "active") {
    throw badRequest("Cannot create a schedule on an inactive route.", { field: "routeId" });
  }

  const operator = await one<{ id: string; status: string }>(
    "SELECT id, status FROM operators WHERE id = ?",
    operatorId,
  );
  if (!operator) throw notFound("Operator not found.");
  if (operator.status !== "active") {
    throw badRequest("Cannot create a schedule with an inactive operator.", {
      field: "operatorId",
    });
  }

  let train: { id: string; status: string; operator_id: string; seat_capacity: number } | undefined;
  if (input.trainId) {
    train = await one<{ id: string; status: string; operator_id: string; seat_capacity: number }>(
      "SELECT id, status, operator_id, seat_capacity FROM trains WHERE id = ?",
      input.trainId,
    );
    if (!train) throw notFound("Train not found.");
    if (train.status !== "active") {
      throw badRequest("Cannot assign an inactive train to a schedule.", { field: "trainId" });
    }
    if (train.operator_id !== operatorId) {
      throw badRequest("The selected train does not belong to the selected operator.", {
        field: "trainId",
      });
    }
  }

  const durationMin = input.durationMin ?? 0;
  if (!Number.isInteger(durationMin) || durationMin < 1) {
    throw badRequest('"durationMin" must be a whole number greater than 0.', {
      field: "durationMin",
    });
  }

  const priceCents = input.priceCents ?? 0;
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    throw badRequest('"priceCents" must be a non-negative whole number.', { field: "priceCents" });
  }

  const currency =
    optionalString({ currency: input.currency ?? undefined }, "currency", { max: 10 }) ?? "KES";
  const trainClass =
    optionalString({ trainClass: input.trainClass ?? undefined }, "trainClass", { max: 50 }) ??
    "standard";
  const totalSeats = input.totalSeats ?? train?.seat_capacity ?? 0;
  if (!Number.isInteger(totalSeats) || totalSeats < 1) {
    throw badRequest('"totalSeats" must be a whole number greater than 0.', {
      field: "totalSeats",
    });
  }

  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
    "cancelled",
  ]);

  const existing = await one<{ id: string }>(
    "SELECT id FROM train_schedules WHERE train_route_id = ? AND operator_id = ? AND depart_time = ?",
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

  if (train) {
    const trainConflict = await one<{ id: string }>(
      "SELECT id FROM train_schedules WHERE train_id = ? AND depart_time = ? AND status <> 'cancelled'",
      train.id,
      departTime,
    );
    if (trainConflict) {
      throw conflict(
        "train_overlap",
        "The selected train already has a schedule at this departure time.",
        { field: "trainId" },
      );
    }
  }

  const now = new Date().toISOString();
  const id = newId();
  await run(
    `INSERT INTO train_schedules
       (id, train_route_id, operator_id, train_id, depart_time, arrival_time, duration_min, price_cents,
        currency, train_class, total_seats, amenities, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...[
      id,
      routeId,
      operatorId,
      train?.id ?? null,
      departTime,
      arrivalTime,
      durationMin,
      priceCents,
      currency,
      trainClass,
      totalSeats,
      JSON.stringify(amenities),
      status,
      now,
      now,
    ],
  );

  return (await getTrainSchedule(id)) as TrainSchedule;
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

export async function updateTrainSchedule(
  id: string,
  input: UpdateTrainScheduleInput,
): Promise<TrainSchedule | undefined> {
  const existing = await getTrainSchedule(id);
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
    const route = await one<{ id: string; status: string }>(
      "SELECT id, status FROM train_routes WHERE id = ?",
      routeId,
    );
    if (!route) throw notFound("Train route not found.");
    if (route.status !== "active") {
      throw badRequest("Cannot assign an inactive route to a schedule.", { field: "routeId" });
    }
    updates.push("train_route_id = ?");
    params.push(routeId);
    newRouteId = routeId;
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
      min: 1,
      max: 100,
    });
    const operator = await one<{ id: string; status: string }>(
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
    const durationMin = requiredNumber({ durationMin: input.durationMin }, "durationMin", {
      min: 1,
      integer: true,
    });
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
    updates.push("train_class = ?");
    params.push(trainClass);
  }
  if (input.totalSeats !== null && input.totalSeats !== undefined) {
    const totalSeats = requiredNumber({ totalSeats: input.totalSeats }, "totalSeats", {
      min: 1,
      integer: true,
    });
    updates.push("total_seats = ?");
    params.push(totalSeats);
  }
  if (input.amenities !== null && input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.trainId !== null && input.trainId !== undefined) {
    if (input.trainId) {
      const t = await one<{ id: string; status: string; operator_id: string }>(
        "SELECT id, status, operator_id FROM trains WHERE id = ?",
        input.trainId,
      );
      if (!t) throw notFound("Train not found.");
      if (t.status !== "active") {
        throw badRequest("Cannot assign an inactive train to a schedule.", { field: "trainId" });
      }
      if (t.operator_id !== newOperatorId) {
        throw badRequest("The selected train does not belong to the selected operator.", {
          field: "trainId",
        });
      }
    }
    updates.push("train_id = ?");
    params.push(input.trainId);
    newTrainId = input.trainId;
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", [
      "active",
      "inactive",
      "cancelled",
    ]);
    updates.push("status = ?");
    params.push(status);
  }

  if (
    (input.routeId !== undefined ||
      input.operatorId !== undefined ||
      input.departTime !== undefined) &&
    !(
      input.routeId === undefined &&
      input.operatorId === undefined &&
      input.departTime === undefined
    )
  ) {
    const duplicate = await one<{ id: string }>(
      "SELECT id FROM train_schedules WHERE train_route_id = ? AND operator_id = ? AND depart_time = ? AND id <> ?",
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

  if ((input.trainId !== null && input.trainId !== undefined) || newTrainId !== existing.trainId) {
    const targetTrainId = input.trainId ?? existing.trainId;
    if (targetTrainId) {
      const trainConflict = await one<{ id: string }>(
        "SELECT id FROM train_schedules WHERE train_id = ? AND depart_time = ? AND status <> 'cancelled' AND id <> ?",
        targetTrainId,
        newDepartTime,
        id,
      );
      if (trainConflict) {
        throw conflict(
          "train_overlap",
          "The selected train already has a schedule at this departure time.",
          { field: "trainId" },
        );
      }
    }
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE train_schedules SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getTrainSchedule(id);
}

export async function setTrainScheduleStatus(
  id: string,
  status: TrainStatus,
): Promise<TrainSchedule | undefined> {
  return await updateTrainSchedule(id, { status });
}

export async function deleteTrainSchedule(id: string): Promise<void> {
  const existing = await getTrainSchedule(id);
  if (!existing) throw notFound("Schedule not found.");

  const bookingsAssigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM booking_seats WHERE schedule_id = ?",
    id,
  );
  if (Number(bookingsAssigned?.count ?? 0) > 0) {
    throw conflict(
      "schedule_in_use",
      "Cannot delete a schedule that has bookings assigned. Cancel the schedule instead.",
    );
  }

  await run("DELETE FROM train_schedules WHERE id = ?", id);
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

export async function listBuses(filters: BusFilters = {}): Promise<Bus[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query) {
    const like = `%${filters.query.toLowerCase()}%`;
    conditions.push(`LOWER(b.registration_number) LIKE ? OR LOWER(b.name) LIKE ?`);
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

  const rows = await all<BusRow>(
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

export async function getBus(id: string): Promise<Bus | undefined> {
  const row = await one<BusRow>(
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

export async function createBus(input: CreateBusInput): Promise<Bus> {
  const registrationNumber = requiredString(
    { registrationNumber: input.registrationNumber },
    "registrationNumber",
    { min: 2, max: 50 },
  );
  const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
  const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
    min: 1,
    max: 100,
  });
  const model =
    optionalString({ model: input.model ?? undefined }, "model", {
      max: 100,
    }) ?? "";
  const busType = requiredEnum({ busType: input.busType ?? "standard" }, "busType", [
    "standard",
    "luxury",
    "vip",
    "economy",
  ]);
  const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity ?? 0 }, "seatCapacity", {
    min: 1,
    max: 100,
    integer: true,
  });
  const amenities = input.amenities ?? [];
  const status = requiredEnum({ status: input.status ?? "active" }, "status", [
    "active",
    "inactive",
    "maintenance",
  ]);

  // Ensure the operator exists.
  const operator = await one<{ id: string; name: string }>(
    "SELECT id, name FROM operators WHERE id = ?",
    operatorId,
  );
  if (!operator) throw notFound("Operator not found.");

  // Ensure the registration number is unique.
  const existing = await one<{ id: string }>(
    "SELECT id FROM buses WHERE registration_number = ?",
    registrationNumber,
  );
  if (existing) {
    throw conflict(
      "registration_number_taken",
      "A bus with this registration number already exists.",
      {
        field: "registrationNumber",
      },
    );
  }

  const now = new Date().toISOString();
  const id = newId();
  await run(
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

  return (await getBus(id)) as Bus;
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

export async function updateBus(id: string, input: UpdateBusInput): Promise<Bus | undefined> {
  const existing = await getBus(id);
  if (!existing) return undefined;

  const updates: string[] = [];
  const params: SqlValue[] = [];

  if (input.name !== undefined) {
    const name = requiredString({ name: input.name }, "name", { min: 2, max: 100 });
    updates.push("name = ?");
    params.push(name);
  }
  if (input.operatorId !== undefined) {
    const operatorId = requiredString({ operatorId: input.operatorId }, "operatorId", {
      min: 1,
      max: 100,
    });
    const operator = await one<{ id: string }>("SELECT id FROM operators WHERE id = ?", operatorId);
    if (!operator) throw notFound("Operator not found.");
    updates.push("operator_id = ?");
    params.push(operatorId);
  }
  if (input.model !== undefined) {
    updates.push("model = ?");
    params.push(input.model);
  }
  if (input.busType !== undefined) {
    const busType = requiredEnum({ busType: input.busType }, "busType", [
      "standard",
      "luxury",
      "vip",
      "economy",
    ]);
    updates.push("bus_type = ?");
    params.push(busType);
  }
  if (input.seatCapacity !== undefined) {
    const seatCapacity = requiredNumber({ seatCapacity: input.seatCapacity }, "seatCapacity", {
      min: 1,
      max: 100,
      integer: true,
    });
    updates.push("seat_capacity = ?");
    params.push(seatCapacity);
  }
  if (input.amenities !== undefined) {
    updates.push("amenities = ?");
    params.push(JSON.stringify(input.amenities));
  }
  if (input.status !== undefined) {
    const status = requiredEnum({ status: input.status }, "status", [
      "active",
      "inactive",
      "maintenance",
    ]);
    updates.push("status = ?");
    params.push(status);
  }

  if (updates.length === 0) return existing;

  updates.push("updated_at = ?");
  params.push(new Date().toISOString());
  params.push(id);

  await run(`UPDATE buses SET ${updates.join(", ")} WHERE id = ?`, ...params);

  return await getBus(id);
}

export async function setBusStatus(id: string, status: BusStatus): Promise<Bus | undefined> {
  return await updateBus(id, { status });
}

export async function deleteBus(id: string): Promise<void> {
  const existing = await getBus(id);
  if (!existing) throw notFound("Bus not found.");

  // Prevent deletion if schedules reference this bus.
  const assigned = await one<{ count: string }>(
    "SELECT COUNT(*) AS count FROM schedules WHERE bus_id = ?",
    id,
  );
  if (Number(assigned?.count ?? 0) > 0) {
    throw conflict(
      "bus_in_use",
      "Cannot delete a bus that is assigned to one or more schedules. Remove the schedule assignments first.",
    );
  }

  await run("DELETE FROM buses WHERE id = ?", id);
}
