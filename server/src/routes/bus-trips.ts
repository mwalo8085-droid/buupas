import { Router, type Request, type Response, type NextFunction } from "express";
import { pool } from "../db";

const router: Router = Router();

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NAIROBI_TIMEZONE = "Africa/Nairobi";
const DAY_MS = 86_400_000;
const MAX_DAYS_AHEAD = 365;
const PASSENGERS_MIN = 1;
const PASSENGERS_MAX = 6;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Current calendar date in Nairobi (YYYY-MM-DD). */
function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return new Date(parsed.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Build UTC departure/arrival instants from a Nairobi-local travel date and
 * departure time. The departure time is normalised to HH:MM so values that
 * include seconds (e.g. "06:30:00") are handled safely.
 */
function tripInstants(
  travelDate: string,
  departTime: string,
  durationMin: number,
): { departureAt: string; arrivalAt: string } {
  const normalized = String(departTime).split(":").slice(0, 2).join(":");
  const departure = new Date(`${travelDate}T${normalized}:00+03:00`);
  const arrival = new Date(departure.getTime() + durationMin * 60_000);
  return {
    departureAt: departure.toISOString(),
    arrivalAt: arrival.toISOString(),
  };
}

function parseAmenities(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

// ---------------------------------------------------------------------------
// Validation errors
// ---------------------------------------------------------------------------

class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateDate(value: string | undefined, field = "date"): string {
  if (!value || !DATE_RE.test(value)) {
    throw new ApiError(400, "invalid_request", `"${field}" is required in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, "invalid_request", `"${field}" must be a valid calendar date.`);
  }
  const today = todayInNairobi();
  if (value < today) {
    throw new ApiError(400, "invalid_request", `"${field}" cannot be in the past.`);
  }
  if (value > addDays(today, MAX_DAYS_AHEAD)) {
    throw new ApiError(400, "invalid_request", `"${field}" must be within the next 365 days.`);
  }
  return value;
}

function validatePassengers(value: string | undefined): number {
  const raw = value === undefined || value === "" ? "1" : value;
  if (!/^\d+$/.test(raw)) {
    throw new ApiError(400, "invalid_request", '"passengers" must be a whole number between 1 and 6.');
  }
  const passengers = Number(raw);
  if (!Number.isInteger(passengers) || passengers < PASSENGERS_MIN || passengers > PASSENGERS_MAX) {
    throw new ApiError(400, "invalid_request", '"passengers" must be a whole number between 1 and 6.');
  }
  return passengers;
}

// ---------------------------------------------------------------------------
// Shared trip query (availability)
// ---------------------------------------------------------------------------

/**
 * Base columns plus a date-specific booked-seats count that only counts seats
 * belonging to confirmed bookings or unexpired pending bookings. Cancelled,
 * expired, and expired-pending bookings do not consume seats.
 */
const TRIP_SELECT = `
  SELECT
    sch.id,
    sch.route_id,
    sch.depart_time,
    sch.duration_min,
    sch.price_cents,
    sch.currency,
    sch.bus_class,
    sch.total_seats,
    sch.amenities,
    o.id AS operator_id,
    o.name AS operator_name,
    o.rating AS operator_rating,
    o.logo_url AS operator_logo_url,
    rt.id AS route_id,
    rt.distance_km,
    oc.id AS origin_id,
    oc.name AS origin_name,
    dc.id AS destination_id,
    dc.name AS destination_name,
    COALESCE((
      SELECT COUNT(*)
      FROM booking_seats bs
      JOIN bookings b ON b.id = bs.booking_id
      WHERE bs.schedule_id = sch.id
        AND bs.travel_date = $travel_date
        AND (
          b.status = 'confirmed'
          OR (b.status = 'pending' AND b.expires_at > NOW())
        )
    ), 0) AS booked_seats
  FROM schedules sch
  JOIN routes rt ON rt.id = sch.route_id
  JOIN operators o ON o.id = sch.operator_id
  JOIN cities oc ON oc.id = rt.origin_city_id
  JOIN cities dc ON dc.id = rt.destination_city_id
  LEFT JOIN buses b ON b.id = sch.bus_id
`;

type TripRow = {
  id: string;
  route_id: string;
  depart_time: string;
  duration_min: number;
  price_cents: number;
  currency: string;
  bus_class: string;
  total_seats: number;
  amenities: string;
  operator_id: string;
  operator_name: string;
  operator_rating: number;
  operator_logo_url: string | null;
  distance_km: number | null;
  origin_id: string;
  origin_name: string;
  destination_id: string;
  destination_name: string;
  booked_seats: number;
};

type MappedTrip = {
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
  bookedSeats: number;
};

function toTrip(row: TripRow, travelDate: string): MappedTrip {
  const { departureAt, arrivalAt } = tripInstants(travelDate, row.depart_time, row.duration_min);
  const booked = Number(row.booked_seats ?? 0);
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
    amenities: parseAmenities(row.amenities),
    totalSeats: row.total_seats,
    seatsAvailable: Math.max(0, row.total_seats - booked),
    bookedSeats: booked,
  };
}

// ---------------------------------------------------------------------------
// City resolution
// ---------------------------------------------------------------------------

async function resolveCity(input: string): Promise<{
  id: string;
  name: string;
  county: string | null;
  country: string;
} | undefined> {
  const term = input.split(",")[0]?.trim();
  if (!term) return undefined;
  const result = await pool.query<{
    id: string;
    name: string;
    county: string | null;
    country: string;
  }>(
    `SELECT id, name, county, country FROM cities
     WHERE lower(id) = lower($1) OR lower(name) = lower($1)
     LIMIT 1`,
    [term],
  );
  return result.rows[0];
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

/** GET /api/v1/bus/trips */
export async function searchTripsHandler(req: Request, res: Response): Promise<Response> {
  try {
    const fromInput = String(req.query.from ?? "").trim();
    const toInput = String(req.query.to ?? "").trim();
    const dateInput = req.query.date === undefined ? undefined : String(req.query.date);
    const passengersInput =
      req.query.passengers === undefined ? undefined : String(req.query.passengers);

    if (!fromInput || !toInput) {
      return res.status(400).json({
        error: { code: "invalid_request", message: '"from" and "to" are required, for example: ?from=Nairobi&to=Mombasa' },
      });
    }

    const travelDate = dateInput === undefined ? todayInNairobi() : validateDate(dateInput);
    const passengers = validatePassengers(passengersInput);

    // Resolve cities case-insensitively by id or name.
    const fromCity = await resolveCity(fromInput);
    const toCity = await resolveCity(toInput);

    if (!fromCity || !toCity) {
      return res.json({
        from: fromCity ?? null,
        to: toCity ?? null,
        travelDate,
        passengers,
        trips: [],
      });
    }

    const params: any[] = [fromCity.id, toCity.id, travelDate];
    const sql = `
      ${TRIP_SELECT}
      WHERE rt.origin_city_id = $1
        AND rt.destination_city_id = $2
        AND sch.status = 'active'
        AND rt.status = 'active'
        AND o.status = 'active'
        AND (sch.bus_id IS NULL OR b.status = 'active')
      ORDER BY sch.depart_time
    `;

    const result = await pool.query<TripRow>(sql, params);
    const trips = result.rows
      .map((row) => toTrip(row, travelDate))
      .filter((trip) => trip.seatsAvailable >= passengers);

    return res.json({
      from: fromCity,
      to: toCity,
      travelDate,
      passengers,
      trips,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    console.error("Database error:", error);
    return res.status(500).json({ error: { code: "internal_error", message: "Internal server error" } });
  }
}

/** GET /api/v1/bus/trips/:scheduleId */
export async function getTripDetailHandler(req: Request, res: Response): Promise<Response> {
  try {
    const { scheduleId } = req.params;
    const dateInput = req.query.date === undefined ? undefined : String(req.query.date);

    if (!scheduleId || typeof scheduleId !== "string" || scheduleId.trim() === "") {
      return res.status(400).json({ error: { code: "invalid_request", message: '"scheduleId" is required.' } });
    }

    const travelDate = dateInput === undefined ? todayInNairobi() : validateDate(dateInput);

    const params: any[] = [scheduleId.trim(), travelDate];
    const sql = `
      ${TRIP_SELECT}
      WHERE sch.id = $1
        AND sch.status = 'active'
        AND rt.status = 'active'
        AND o.status = 'active'
        AND (sch.bus_id IS NULL OR b.status = 'active')
    `;

    const result = await pool.query<TripRow>(sql, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: { code: "not_found", message: "That bus trip does not exist." } });
    }

    const row = result.rows[0];
    const trip = toTrip(row, travelDate);

    // bookedSeats: only seats belonging to confirmed bookings or unexpired
    // pending bookings for the requested travel date.
    const bookedResult = await pool.query<{ seat_number: number }>(
      `
      SELECT bs.seat_number
      FROM booking_seats bs
      JOIN bookings b ON b.id = bs.booking_id
      WHERE bs.schedule_id = $1
        AND bs.travel_date = $2
        AND (
          b.status = 'confirmed'
          OR (b.status = 'pending' AND b.expires_at > NOW())
        )
      ORDER BY bs.seat_number
      `,
      [scheduleId.trim(), travelDate],
    );

    return res.json({
      ...trip,
      bookedSeats: bookedResult.rows.map((r) => r.seat_number),
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    console.error("Database error:", error);
    return res.status(500).json({ error: { code: "internal_error", message: "Internal server error" } });
  }
}

function asyncHandler(
  handler: (req: Request, res: Response) => Promise<Response>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    handler(req, res).catch((error) => next(error));
  };
}

router.get("/", asyncHandler(searchTripsHandler));
router.get("/:scheduleId", asyncHandler(getTripDetailHandler));

router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  console.error("Unhandled bus-trips error:", err);
  return res.status(500).json({ error: { code: "internal_error", message: "Internal server error" } });
});

export default router;
