import { all, one } from "../db";
import { slugify } from "@/lib/site";

/**
 * Read-only queries that feed the sitemap and the public landing pages (routes, operators,
 * hotels). Only things a customer can actually book are returned, so we never ask Google to
 * index a page that leads nowhere.
 */

export type SeoRoute = {
  originId: string;
  originName: string;
  originCountry: string;
  destinationId: string;
  destinationName: string;
  destinationCountry: string;
  distanceKm: number | null;
  durationMin: number;
  fromPriceCents: number;
  currency: string;
  operatorCount: number;
  updatedAt: string | null;
};

type SeoRouteRow = {
  origin_id: string;
  origin_name: string;
  origin_country: string;
  destination_id: string;
  destination_name: string;
  destination_country: string;
  distance_km: number | null;
  duration_min: number;
  from_price_cents: number | string;
  currency: string;
  operator_count: number | string;
  updated_at: string | null;
};

const ROUTE_SELECT = `
  SELECT oc.id AS origin_id, oc.name AS origin_name, oc.country AS origin_country,
         dc.id AS destination_id, dc.name AS destination_name, dc.country AS destination_country,
         r.distance_km, r.duration_min, r.currency, r.updated_at,
         MIN(s.price_cents) AS from_price_cents,
         COUNT(DISTINCT s.operator_id) AS operator_count
  FROM routes r
  JOIN cities oc ON oc.id = r.origin_city_id
  JOIN cities dc ON dc.id = r.destination_city_id
  JOIN schedules s ON s.route_id = r.id AND s.status = 'active'
  JOIN operators o ON o.id = s.operator_id AND o.status = 'active'
`;

const ROUTE_GROUP = `
  GROUP BY r.id, oc.id, oc.name, oc.country, dc.id, dc.name, dc.country,
           r.distance_km, r.duration_min, r.currency, r.updated_at
`;

function toSeoRoute(row: SeoRouteRow): SeoRoute {
  return {
    originId: row.origin_id,
    originName: row.origin_name,
    originCountry: row.origin_country,
    destinationId: row.destination_id,
    destinationName: row.destination_name,
    destinationCountry: row.destination_country,
    distanceKm: row.distance_km,
    durationMin: row.duration_min,
    fromPriceCents: Number(row.from_price_cents),
    currency: row.currency,
    operatorCount: Number(row.operator_count),
    updatedAt: row.updated_at || null,
  };
}

/** Every active route that has at least one bookable schedule. */
export async function listSeoRoutes(): Promise<SeoRoute[]> {
  const rows = await all<SeoRouteRow>(
    `${ROUTE_SELECT} WHERE r.status = 'active' ${ROUTE_GROUP} ORDER BY oc.name, dc.name`,
  );
  return rows.map(toSeoRoute);
}

/** Busiest routes first: more operators, then cheaper. */
export async function listPopularRoutes(limit = 12): Promise<SeoRoute[]> {
  const rows = await all<SeoRouteRow>(
    `${ROUTE_SELECT} WHERE r.status = 'active' ${ROUTE_GROUP}
     ORDER BY COUNT(DISTINCT s.operator_id) DESC, MIN(s.price_cents) ASC, oc.name, dc.name
     LIMIT ?`,
    limit,
  );
  return rows.map(toSeoRoute);
}

export async function getSeoRoute(originId: string, destinationId: string): Promise<SeoRoute | undefined> {
  const row = await one<SeoRouteRow>(
    `${ROUTE_SELECT} WHERE r.status = 'active' AND oc.id = ? AND dc.id = ? ${ROUTE_GROUP}`,
    originId,
    destinationId,
  );
  return row ? toSeoRoute(row) : undefined;
}

export type SeoOperator = {
  id: string;
  /** The slug as stored by the admin (can contain capitals or spaces, e.g. "Greenline safaris"). */
  slug: string;
  /** Clean, lowercase, hyphenated version used in every public URL and the sitemap. */
  urlSlug: string;
  name: string;
  rating: number;
  updatedAt: string | null;
};

type SeoOperatorRow = { id: string; slug: string; name: string; rating: number; updated_at: string | null };

function toSeoOperator(row: SeoOperatorRow): SeoOperator {
  return {
    id: row.id,
    slug: row.slug,
    urlSlug: slugify(row.slug) || slugify(row.name) || row.id,
    name: row.name,
    rating: Number(row.rating),
    updatedAt: row.updated_at || null,
  };
}

/** Active operators that have at least one active schedule on an active route. */
export async function listSeoOperators(limit = 200): Promise<SeoOperator[]> {
  const rows = await all<SeoOperatorRow>(
    `SELECT o.id, o.slug, o.name, o.rating, o.updated_at
     FROM operators o
     WHERE o.status = 'active'
       AND EXISTS (
         SELECT 1 FROM schedules s JOIN routes r ON r.id = s.route_id
         WHERE s.operator_id = o.id AND s.status = 'active' AND r.status = 'active')
     ORDER BY o.rating DESC, o.name
     LIMIT ?`,
    limit,
  );
  return rows.map(toSeoOperator);
}

/**
 * Finds an operator from whatever the URL contains: the clean slug (`greenline-safaris`) or the
 * messy stored one (`Greenline safaris`, `BLUENILE`). Matching ignores case, spaces and symbols.
 */
export async function getSeoOperator(slug: string): Promise<SeoOperator | undefined> {
  let raw = slug;
  try {
    raw = decodeURIComponent(slug); // "Greenline%20safaris" -> "Greenline safaris"
  } catch {
    // keep the value as it came
  }
  const wanted = slugify(raw);
  if (!wanted) return undefined;
  const row = await one<SeoOperatorRow>(
    `SELECT id, slug, name, rating, updated_at
     FROM operators
     WHERE status = 'active'
       AND TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(slug, '[^a-zA-Z0-9]+', '-', 'g'))) = ?
     ORDER BY id
     LIMIT 1`,
    wanted,
  );
  return row ? toSeoOperator(row) : undefined;
}

export type RouteDeparture = {
  departTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  operatorName: string;
  operatorUrlSlug: string;
};

/** Every active scheduled departure on a route, in time order. Real data only. */
export async function listRouteDepartures(originId: string, destinationId: string): Promise<RouteDeparture[]> {
  const rows = await all<{
    depart_time: string;
    duration_min: number;
    price_cents: number;
    currency: string;
    bus_class: string;
    operator_name: string;
    operator_slug: string;
  }>(
    `SELECT s.depart_time, s.duration_min, s.price_cents, s.currency, s.bus_class,
            o.name AS operator_name, o.slug AS operator_slug
     FROM schedules s
     JOIN routes r ON r.id = s.route_id
     JOIN operators o ON o.id = s.operator_id
     WHERE s.status = 'active' AND r.status = 'active' AND o.status = 'active'
       AND r.origin_city_id = ? AND r.destination_city_id = ?
     ORDER BY s.depart_time, o.name`,
    originId,
    destinationId,
  );
  return rows.map((row) => ({
    departTime: row.depart_time,
    durationMin: row.duration_min,
    priceCents: row.price_cents,
    currency: row.currency,
    busClass: row.bus_class,
    operatorName: row.operator_name,
    operatorUrlSlug: slugify(row.operator_slug) || slugify(row.operator_name),
  }));
}

/** Operators running a route, for the route landing page. */
export async function listRouteOperators(originId: string, destinationId: string): Promise<SeoOperator[]> {
  const rows = await all<SeoOperatorRow>(
    `SELECT DISTINCT o.id, o.slug, o.name, o.rating, o.updated_at
     FROM schedules s
     JOIN routes r ON r.id = s.route_id
     JOIN operators o ON o.id = s.operator_id
     WHERE s.status = 'active' AND r.status = 'active' AND o.status = 'active'
       AND r.origin_city_id = ? AND r.destination_city_id = ?
     ORDER BY o.rating DESC, o.name`,
    originId,
    destinationId,
  );
  return rows.map(toSeoOperator);
}

export type OperatorRoute = SeoRoute;

/** Routes an operator runs, with that operator's own cheapest fare. */
export async function listOperatorRoutes(operatorId: string): Promise<OperatorRoute[]> {
  const rows = await all<SeoRouteRow>(
    `${ROUTE_SELECT} WHERE r.status = 'active' AND o.id = ? ${ROUTE_GROUP} ORDER BY oc.name, dc.name`,
    operatorId,
  );
  return rows.map(toSeoRoute);
}

export type SeoHotel = {
  slug: string;
  name: string;
  city: string;
  description: string;
  image: string;
  starRating: number;
  createdAt: string | null;
};

type SeoHotelRow = {
  slug: string;
  name: string;
  city: string;
  description: string;
  image: string;
  star_rating: number;
  created_at: string | null;
};

function toSeoHotel(row: SeoHotelRow): SeoHotel {
  return {
    slug: row.slug,
    name: row.name,
    city: row.city,
    description: row.description,
    image: row.image,
    starRating: row.star_rating,
    createdAt: row.created_at || null,
  };
}

export async function listSeoHotels(): Promise<SeoHotel[]> {
  const rows = await all<SeoHotelRow>(
    `SELECT h.slug, h.name, c.name AS city, h.description, h.image, h.star_rating, h.created_at
     FROM hotels h JOIN cities c ON c.id = h.city_id
     ORDER BY c.name, h.name`,
  );
  return rows.map(toSeoHotel);
}

export async function getSeoHotel(slug: string): Promise<SeoHotel | undefined> {
  const row = await one<SeoHotelRow>(
    `SELECT h.slug, h.name, c.name AS city, h.description, h.image, h.star_rating, h.created_at
     FROM hotels h JOIN cities c ON c.id = h.city_id WHERE h.slug = ?`,
    slug,
  );
  return row ? toSeoHotel(row) : undefined;
}

/** Routes leaving a city, for "other routes from X" links. */
export async function listRoutesFromCity(originId: string, limit = 8): Promise<SeoRoute[]> {
  const rows = await all<SeoRouteRow>(
    `${ROUTE_SELECT} WHERE r.status = 'active' AND oc.id = ? ${ROUTE_GROUP}
     ORDER BY COUNT(DISTINCT s.operator_id) DESC, dc.name LIMIT ?`,
    originId,
    limit,
  );
  return rows.map(toSeoRoute);
}
