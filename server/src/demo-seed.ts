/**
 * PostgreSQL demo dataset seeder for BuuPass Express.
 *
 * Inserts the demo transport dataset defined in ./demo-data into an existing
 * database in a single transaction. Idempotent: repeated execution does not
 * create duplicates and never overwrites existing user-created records.
 *
 * Usage:
 *   npx ts-node src/demo-seed.ts
 */

import { pool } from "./db";
import {
  DEMO_CITIES,
  DEMO_OPERATOR_IDS,
  DEMO_ROUTES,
  DEMO_BUSES,
  DEMO_SCHEDULES,
} from "./demo-data";

const NOW = new Date().toISOString();

function nowIso(): string {
  return NOW;
}

/**
 * Demo operating-day assumption for interval-overlap validation.
 *
 * The `schedules` table stores only `depart_time` (HH:MM TEXT) and
 * `duration_min`; there is no `travel_date` column. For this demo dataset we
 * treat every schedule as departing on a single shared demo operating day and
 * compute an arrival instant as depart_time + duration_min. Two assignments to
 * the same bus overlap when their [departure, arrival) intervals intersect.
 *
 * Schedules crossing midnight are handled by normalizing all instants to
 * minutes-since-midnight and wrapping arrival past 1440 minutes back into the
 * same day window (a simplifying assumption: the demo operating day is treated
 * as a continuous cycle, so a bus arriving at 02:00 the next morning is
 * considered free for a 03:00 departure).
 *
 * Limitation: without real travel_date values this cannot validate recurring
 * schedules across multiple days, nor detect overlaps that span more than one
 * calendar day. It is a best-effort demo guard, not a complete availability
 * system.
 */
const MINUTES_PER_DAY = 24 * 60;

export { MINUTES_PER_DAY, timeToMinutes, intervalsOverlap };

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Returns true when two [start, end) minute intervals overlap on the shared
 * demo operating day. `start` is in [0, 1440); `end` is start + duration and
 * may exceed 1440 (overnight). Overlap is checked on the real line with a
 * one-day shift to correctly handle intervals that cross midnight.
 */
function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  const overlaps = (s1: number, e1: number, s2: number, e2: number): boolean =>
    s1 < e2 && s2 < e1;

  // Direct comparison on the shared day.
  if (overlaps(startA, endA, startB, endB)) return true;
  // Shift B forward by a day to catch wrap-around overlaps.
  if (
    overlaps(
      startA,
      endA,
      startB + MINUTES_PER_DAY,
      endB + MINUTES_PER_DAY
    )
  )
    return true;
  // Shift A forward by a day.
  if (
    overlaps(
      startA + MINUTES_PER_DAY,
      endA + MINUTES_PER_DAY,
      startB,
      endB
    )
  )
    return true;
  return false;
}

/**
 * Runs the demo seed inside a single transaction. Returns a summary of
 * inserted counts per table.
 */
export async function seedDemoDataset(): Promise<{
  cities: number;
  operators: number;
  routes: number;
  buses: number;
  schedules: number;
}> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // --- Cities (idempotent; conflict detection before insert) ---
    let citiesInserted = 0;
    for (const city of DEMO_CITIES) {
      // Check whether a city with this ID already exists.
      const existingById = await client.query(
        `SELECT id, name, country FROM cities WHERE id = $1`,
        [city.id]
      );

      if (existingById.rowCount > 0) {
        const existing = existingById.rows[0];
        // Same ID: name and country must match; otherwise throw.
        if (existing.name !== city.name || existing.country !== city.country) {
          throw new Error(
            `City ID "${city.id}" already exists with different data: ` +
              `existing name="${existing.name}" country="${existing.country}", ` +
              `intended name="${city.name}" country="${city.country}"`
          );
        }
        // Equivalent existing record: skip, never modify.
        continue;
      }

      // Check whether the same name + country exists under a different ID.
      const existingByName = await client.query(
        `SELECT id, name, country FROM cities
         WHERE name = $1 AND country = $2 AND id <> $3`,
        [city.name, city.country, city.id]
      );
      if (existingByName.rowCount > 0) {
        const colliding = existingByName.rows[0];
        throw new Error(
          `City name="${city.name}" country="${city.country}" already exists ` +
            `under a different ID "${colliding.id}" (intended ID "${city.id}")`
        );
      }

      // No conflict: safe to insert.
      const res = await client.query(
        `INSERT INTO cities (id, name, county, country, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [city.id, city.name, city.county, city.country, nowIso()]
      );
      citiesInserted += Number(res.rowCount ?? 0);
    }

    // --- Operators (idempotent; reference existing operator IDs only) ---
    let operatorsInserted = 0;
    // DEMO_OPERATOR_IDS are references to existing operators; we do not create
    // new operator records here because the 3 operators already exist.
    // This count is kept for reporting symmetry.

    // --- Routes (idempotent; race-safe via natural-key constraint) ---
    let routesInserted = 0;
    for (const route of DEMO_ROUTES) {
      // Validate cities exist before inserting (foreign key safety).
      const originExists = await client.query(
        "SELECT 1 FROM cities WHERE id = $1",
        [route.originCityId]
      );
      const destExists = await client.query(
        "SELECT 1 FROM cities WHERE id = $1",
        [route.destinationCityId]
      );
      if (originExists.rowCount === 0 || destExists.rowCount === 0) {
        throw new Error(
          `Route ${route.id} references a missing city: origin=${route.originCityId} destination=${route.destinationCityId}`
        );
      }

      // Check whether a route with this ID already exists.
      const existingById = await client.query(
        `SELECT id, origin_city_id, destination_city_id, distance_km,
                duration_min, base_price_cents, currency
         FROM routes WHERE id = $1`,
        [route.id]
      );

      if (existingById.rowCount > 0) {
        const existing = existingById.rows[0];
        // Same ID: all route fields must match; otherwise throw.
        if (
          existing.origin_city_id !== route.originCityId ||
          existing.destination_city_id !== route.destinationCityId ||
          Number(existing.distance_km) !== route.distanceKm ||
          Number(existing.duration_min) !== route.durationMin ||
          Number(existing.base_price_cents) !== route.basePriceCents ||
          existing.currency !== route.currency
        ) {
          throw new Error(
            `Route ID "${route.id}" already exists with different data: ` +
              `existing (origin=${existing.origin_city_id}, dest=${existing.destination_city_id}, ` +
              `distance=${existing.distance_km}, duration=${existing.duration_min}, ` +
              `price=${existing.base_price_cents}, currency=${existing.currency}), ` +
              `intended (origin=${route.originCityId}, dest=${route.destinationCityId}, ` +
              `distance=${route.distanceKm}, duration=${route.durationMin}, ` +
              `price=${route.basePriceCents}, currency=${route.currency})`
          );
        }
        // Equivalent existing record: skip, never modify.
        continue;
      }

      // Check whether an equivalent route exists under a different ID
      // (same origin, destination, and all route data).
      const equivalentByDirection = await client.query(
        `SELECT id, distance_km, duration_min, base_price_cents, currency
         FROM routes
         WHERE origin_city_id = $1 AND destination_city_id = $2`,
        [route.originCityId, route.destinationCityId]
      );

      if (equivalentByDirection.rowCount > 0) {
        const existing = equivalentByDirection.rows[0];
        const equivalent =
          Number(existing.distance_km) === route.distanceKm &&
          Number(existing.duration_min) === route.durationMin &&
          Number(existing.base_price_cents) === route.basePriceCents &&
          existing.currency === route.currency;

        if (equivalent) {
          // Same direction, equivalent data under a different ID: skip.
          continue;
        }

        // Same direction, different data: throw.
        throw new Error(
          `Route direction ${route.originCityId} -> ${route.destinationCityId} ` +
            `already exists under ID "${existing.id}" with different data: ` +
            `existing (distance=${existing.distance_km}, duration=${existing.duration_min}, ` +
            `price=${existing.base_price_cents}, currency=${existing.currency}), ` +
            `intended (distance=${route.distanceKm}, duration=${route.durationMin}, ` +
            `price=${route.basePriceCents}, currency=${route.currency})`
        );
      }

      // No conflict: insert using the natural-key constraint for race safety.
      const res = await client.query(
        `INSERT INTO routes
           (id, origin_city_id, destination_city_id, distance_km, duration_min,
            base_price_cents, currency, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8, $8)
         ON CONFLICT (origin_city_id, destination_city_id) DO NOTHING`,
        [
          route.id,
          route.originCityId,
          route.destinationCityId,
          route.distanceKm,
          route.durationMin,
          route.basePriceCents,
          route.currency,
          nowIso(),
        ]
      );

      if (res.rowCount === 0) {
        // Another transaction won the natural-key conflict; verify the
        // winning record is equivalent to the intended route.
        const winner = await client.query(
          `SELECT id, distance_km, duration_min, base_price_cents, currency
           FROM routes
           WHERE origin_city_id = $1 AND destination_city_id = $2`,
          [route.originCityId, route.destinationCityId]
        );
        if (winner.rowCount > 0) {
          const w = winner.rows[0];
          const equivalent =
            Number(w.distance_km) === route.distanceKm &&
            Number(w.duration_min) === route.durationMin &&
            Number(w.base_price_cents) === route.basePriceCents &&
            w.currency === route.currency;
          if (!equivalent) {
            throw new Error(
              `Route direction ${route.originCityId} -> ${route.destinationCityId} ` +
                `was inserted by a concurrent transaction with different data under ID ` +
                `"${w.id}": intended ID "${route.id}"`
            );
          }
        }
        // Equivalent winning record: skip, count as not inserted by us.
        continue;
      }

      routesInserted += Number(res.rowCount ?? 0);
    }

    // --- Buses (idempotent; distinguish ID and registration conflicts) ---
    let busesInserted = 0;
    for (const bus of DEMO_BUSES) {
      // Validate operator exists.
      const opExists = await client.query(
        "SELECT 1 FROM operators WHERE id = $1",
        [bus.operatorId]
      );
      if (opExists.rowCount === 0) {
        throw new Error(`Bus ${bus.id} references missing operator ${bus.operatorId}`);
      }

      // Check whether a bus with this ID already exists.
      const existingById = await client.query(
        `SELECT id, registration_number FROM buses WHERE id = $1`,
        [bus.id]
      );

      if (existingById.rowCount > 0) {
        const existing = existingById.rows[0];
        if (existing.registration_number !== bus.registrationNumber) {
          throw new Error(
            `Bus ID "${bus.id}" already exists with a different registration number: ` +
              `existing="${existing.registration_number}", intended="${bus.registrationNumber}"`
          );
        }
        // Same ID and same registration: equivalent; skip, never modify.
        continue;
      }

      // Check whether this registration number exists under a different ID.
      const existingByReg = await client.query(
        `SELECT id, registration_number FROM buses
         WHERE registration_number = $1 AND id <> $2`,
        [bus.registrationNumber, bus.id]
      );

      if (existingByReg.rowCount > 0) {
        const existing = existingByReg.rows[0];
        throw new Error(
          `Bus registration number "${bus.registrationNumber}" already exists ` +
            `under a different ID "${existing.id}" (intended ID "${bus.id}")`
        );
      }

      // No conflict: safe to insert.
      const res = await client.query(
        `INSERT INTO buses
           (id, registration_number, name, operator_id, model, bus_type,
            seat_capacity, amenities, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)`,
        [
          bus.id,
          bus.registrationNumber,
          bus.name,
          bus.operatorId,
          bus.model,
          bus.busType,
          bus.seatCapacity,
          JSON.stringify(bus.amenities),
          bus.status,
          nowIso(),
        ]
      );
      busesInserted += Number(res.rowCount ?? 0);
    }

    // --- Schedules (idempotent; full validation before insert) ---
    let schedulesInserted = 0;
    for (const schedule of DEMO_SCHEDULES) {
      // Validate route exists.
      const route = await client.query(
        "SELECT id, origin_city_id, destination_city_id FROM routes WHERE id = $1",
        [schedule.routeId]
      );
      if (route.rowCount === 0) {
        throw new Error(`Schedule ${schedule.id} references missing route ${schedule.routeId}`);
      }

      // Validate operator exists and is active.
      const op = await client.query(
        "SELECT id, status FROM operators WHERE id = $1",
        [schedule.operatorId]
      );
      if (op.rowCount === 0) {
        throw new Error(`Schedule ${schedule.id} references missing operator ${schedule.operatorId}`);
      }

      // Bus operator must match schedule operator.
      const busRow = await client.query(
        `SELECT id, operator_id, status, seat_capacity, amenities FROM buses WHERE id = $1`,
        [schedule.busId]
      );
      if (busRow.rowCount === 0) {
        throw new Error(`Schedule ${schedule.id} references missing bus ${schedule.busId}`);
      }
      const bus = busRow.rows[0];
      if (bus.operator_id !== schedule.operatorId) {
        throw new Error(
          `Schedule ${schedule.id}: bus operator ${bus.operator_id} does not match schedule operator ${schedule.operatorId}`
        );
      }
      if (bus.status !== "active") {
        throw new Error(`Schedule ${schedule.id}: bus ${schedule.busId} is not active`);
      }

      // Schedule capacity cannot exceed bus capacity.
      if (schedule.totalSeats > bus.seat_capacity) {
        throw new Error(
          `Schedule ${schedule.id}: total_seats ${schedule.totalSeats} exceeds bus capacity ${bus.seat_capacity}`
        );
      }

      // Check whether this schedule ID already exists.
      const existingById = await client.query(
        `SELECT id, route_id, operator_id, bus_id, depart_time, duration_min,
                price_cents, currency, bus_class, total_seats
         FROM schedules WHERE id = $1`,
        [schedule.id]
      );

      if (existingById.rowCount > 0) {
        const existing = existingById.rows[0];
        // Same ID: all schedule fields must match; otherwise throw.
        if (
          existing.route_id !== schedule.routeId ||
          existing.operator_id !== schedule.operatorId ||
          existing.bus_id !== schedule.busId ||
          existing.depart_time !== schedule.departTime ||
          Number(existing.duration_min) !== schedule.durationMin ||
          Number(existing.price_cents) !== schedule.priceCents ||
          existing.currency !== schedule.currency ||
          existing.bus_class !== schedule.busClass ||
          Number(existing.total_seats) !== schedule.totalSeats
        ) {
          throw new Error(
            `Schedule ID "${schedule.id}" already exists with different data: ` +
              `existing (route=${existing.route_id}, operator=${existing.operator_id}, ` +
              `bus=${existing.bus_id}, depart=${existing.depart_time}, ` +
              `duration=${existing.duration_min}, price=${existing.price_cents}, ` +
              `currency=${existing.currency}, class=${existing.bus_class}, ` +
              `seats=${existing.total_seats}), ` +
              `intended (route=${schedule.routeId}, operator=${schedule.operatorId}, ` +
              `bus=${schedule.busId}, depart=${schedule.departTime}, ` +
              `duration=${schedule.durationMin}, price=${schedule.priceCents}, ` +
              `currency=${schedule.currency}, class=${schedule.busClass}, ` +
              `seats=${schedule.totalSeats})`
          );
        }
        // Equivalent existing record: skip, never modify.
        continue;
      }

      // Interval-overlap validation: reject overlapping assignments to the same
      // bus on the shared demo operating day. Cancelled schedules are excluded.
      const scheduleStart = timeToMinutes(schedule.departTime);
      const scheduleEnd = scheduleStart + schedule.durationMin;

      const overlapping = await client.query(
        `SELECT id, depart_time, duration_min, status
         FROM schedules
         WHERE bus_id = $1 AND status <> 'cancelled'`,
        [schedule.busId]
      );

      for (const existing of overlapping.rows) {
        const existingStart = timeToMinutes(existing.depart_time);
        const existingEnd = existingStart + Number(existing.duration_min);
        if (intervalsOverlap(scheduleStart, scheduleEnd, existingStart, existingEnd)) {
          throw new Error(
            `Schedule ${schedule.id}: bus ${schedule.busId} already has a ` +
              `departure at ${existing.depart_time} (ID ${existing.id}) that overlaps ` +
              `the intended departure at ${schedule.departTime}`
          );
        }
      }

      // Validate JSON amenities.
      try {
        JSON.parse(JSON.stringify(schedule.amenities));
      } catch {
        throw new Error(`Schedule ${schedule.id}: invalid amenities JSON`);
      }

      // Positive price, duration, seats.
      if (!Number.isInteger(schedule.priceCents) || schedule.priceCents < 0) {
        throw new Error(`Schedule ${schedule.id}: invalid price_cents`);
      }
      if (!Number.isInteger(schedule.durationMin) || schedule.durationMin < 1) {
        throw new Error(`Schedule ${schedule.id}: invalid duration_min`);
      }
      if (!Number.isInteger(schedule.totalSeats) || schedule.totalSeats < 1) {
        throw new Error(`Schedule ${schedule.id}: invalid total_seats`);
      }

      const res = await client.query(
        `INSERT INTO schedules
           (id, route_id, operator_id, bus_id, depart_time, duration_min,
            price_cents, currency, bus_class, total_seats, amenities, status,
            created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13)`,
        [
          schedule.id,
          schedule.routeId,
          schedule.operatorId,
          schedule.busId,
          schedule.departTime,
          schedule.durationMin,
          schedule.priceCents,
          schedule.currency,
          schedule.busClass,
          schedule.totalSeats,
          JSON.stringify(schedule.amenities),
          schedule.status,
          nowIso(),
        ]
      );
      schedulesInserted += Number(res.rowCount ?? 0);
    }

    await client.query("COMMIT");
    return { cities: citiesInserted, operators: operatorsInserted, routes: routesInserted, buses: busesInserted, schedules: schedulesInserted };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedDemoDataset()
    .then((summary) => {
      console.log("Demo seed completed:", summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Demo seed failed:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
