/**
 * Canonical hotel-search domain layer.
 *
 * Pure functions only: types, URL parameter parsing, URL parameter
 * serialization, input normalization/validation, and nationality mapping.
 *
 * No React, no Next.js routing, no API calls, no backend queries. Safe to
 * import from server components, client components, and API routes alike.
 */

/* ------------------------------------------------------------------ */
/* Canonical types                                                    */
/* ------------------------------------------------------------------ */

export interface HotelSearchDestination {
  /** Optional city/hotel identifier (e.g., a city slug such as "nairobi"). */
  id?: string;
  /** Display name shown in the UI (e.g., "Nairobi"). */
  name: string;
}

export interface HotelSearchState {
  destination: HotelSearchDestination;
  checkIn: string; // YYYY-MM-DD or ""
  checkOut: string; // YYYY-MM-DD or ""
  adults: number; // 1â€“10
  children: number; // 0â€“10
  rooms: number; // 1â€“5
  nationality: string; // ISO 3166-1 alpha-2, e.g. "KE"
  page: number; // >= 1
  pageSize: number; // 1â€“100 (serialized as page_size)
}

/** Defaults for a fresh, empty search. Dates default to "" â€” the caller or API layer decides today/tomorrow. */
export const DEFAULT_HOTEL_SEARCH: HotelSearchState = {
  destination: { id: undefined, name: "" },
  checkIn: "",
  checkOut: "",
  adults: 1,
  children: 0,
  rooms: 1,
  nationality: "KE",
  page: 1,
  pageSize: 10,
};

/* ------------------------------------------------------------------ */
/* Nationality mapping                                                */
/* ------------------------------------------------------------------ */

/** Country display name -> ISO 3166-1 alpha-2 code. Lowercase keys. */
const NATIONALITY_NAME_TO_ISO: Record<string, string> = {
  ke: "KE",
  kenya: "KE",
  us: "US",
  usa: "US",
  "united states": "US",
  gb: "GB",
  uk: "GB",
  "united kingdom": "GB",
  ug: "UG",
  uganda: "UG",
  tz: "TZ",
  tanzania: "TZ",
  za: "ZA",
  "south africa": "ZA",
  ae: "AE",
  dubai: "AE",
  "united arab emirates": "AE",
};

/** Set of ISO codes we accept (uppercase). */
const ACCEPTED_ISO_CODES: Set<string> = new Set(
  Object.values(NATIONALITY_NAME_TO_ISO),
);

/**
 * Normalize a free-form nationality value (country name or ISO code) to an
 * ISO 3166-1 alpha-2 code. Unknown or empty values fall back to "KE".
 */
export function normalizeNationality(value: string | null | undefined): string {
  if (!value) return "KE";
  const trimmed = value.trim();
  if (!trimmed) return "KE";

  const upper = trimmed.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper) && ACCEPTED_ISO_CODES.has(upper)) {
    return upper;
  }

  const key = trimmed.toLowerCase();
  return NATIONALITY_NAME_TO_ISO[key] ?? "KE";
}

/* ------------------------------------------------------------------ */
/* Numeric clamping helpers                                           */
/* ------------------------------------------------------------------ */

function clampInt(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return fallback;
  }
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function parseClampedInt(
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const parsed = Number(raw);
  return clampInt(parsed, min, max, fallback);
}

/* ------------------------------------------------------------------ */
/* URL parameter parsing                                              */
/* ------------------------------------------------------------------ */

/**
 * Parse raw URLSearchParams into a canonical HotelSearchState.
 *
 * Rules:
 * - `destination` accepts a city slug or destination name; stored as name.
 * - `destinationName` supplies the display name when present; otherwise the
 *   `destination` value is used as the display name.
 * - `adults` takes precedence over the legacy `guests` alias.
 * - `guests` is accepted only as a fallback for adults.
 * - Children remain independent of adults.
 * - Nationality accepts country names and ISO codes; unknown falls back to KE.
 * - Invalid numeric values safely fall back to defaults.
 * - `CTY_28`-style opaque IDs are not treated as local city IDs.
 */
export function parseHotelSearchParams(
  params: URLSearchParams,
): HotelSearchState {
  const destinationValue = params.get("destination") ?? "";
  const destinationName = params.get("destinationName") ?? "";

  // adults takes precedence over the legacy guests alias.
  const adultsRaw = params.get("adults");
  let adults: number;
  if (adultsRaw !== null && adultsRaw !== undefined && adultsRaw.trim() !== "") {
    adults = parseClampedInt(adultsRaw, 1, 1, 10);
  } else {
    const guestsRaw = params.get("guests");
    adults = parseClampedInt(guestsRaw, 1, 1, 10);
  }

  return {
    destination: {
      id: undefined,
      name: destinationName || destinationValue,
    },
    checkIn: params.get("checkIn") ?? "",
    checkOut: params.get("checkOut") ?? "",
    adults,
    children: parseClampedInt(params.get("children"), 0, 0, 10),
    rooms: parseClampedInt(params.get("rooms"), 1, 1, 5),
    nationality: normalizeNationality(params.get("nationality")),
    page: parseClampedInt(params.get("page"), 1, 1, Number.MAX_SAFE_INTEGER),
    pageSize: parseClampedInt(params.get("page_size"), 10, 1, 100),
  };
}

/* ------------------------------------------------------------------ */
/* URL parameter serialization                                        */
/* ------------------------------------------------------------------ */

/**
 * Serialize a HotelSearchState into URLSearchParams for navigation.
 *
 * Emits: destination, destinationName, checkIn, checkOut, adults, children,
 * rooms, nationality, page, page_size. Does not emit the legacy `guests`
 * alias. Empty dates are omitted. All numeric fields are always emitted.
 */
export function serializeHotelSearchParams(
  state: HotelSearchState,
): URLSearchParams {
  const params = new URLSearchParams();

  if (state.destination.name) {
    params.set("destination", state.destination.name);
    params.set("destinationName", state.destination.name);
  }

  if (state.checkIn) params.set("checkIn", state.checkIn);
  if (state.checkOut) params.set("checkOut", state.checkOut);

  params.set("adults", String(state.adults));
  params.set("children", String(state.children));
  params.set("rooms", String(state.rooms));
  params.set("nationality", state.nationality);
  params.set("page", String(state.page));
  params.set("page_size", String(state.pageSize));

  return params;
}

/* ------------------------------------------------------------------ */
/* Search input normalization and validation                          */
/* ------------------------------------------------------------------ */

/** Partial input shape accepted by normalizeHotelSearch. All fields optional. */
export interface PartialHotelSearchInput {
  destination?: HotelSearchDestination | string;
  checkIn?: string;
  checkOut?: string;
  adults?: number | string;
  /** Legacy alias for adults (from older URL format). */
  guests?: number | string;
  children?: number | string;
  rooms?: number | string;
  nationality?: string;
  page?: number | string;
  pageSize?: number | string; // or page_size
  page_size?: number | string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Normalize and validate a partial hotel-search input into a complete,
 * canonical HotelSearchState. Invalid values fall back to defaults rather
 * than throwing â€” callers use validateHotelSearch for error reporting.
 */
export function normalizeHotelSearch(
  input: PartialHotelSearchInput,
): HotelSearchState {
  let destination: HotelSearchDestination;
  if (typeof input.destination === "string") {
    destination = { id: undefined, name: input.destination };
  } else if (input.destination) {
    destination = { id: input.destination.id, name: input.destination.name };
  } else {
    destination = { id: undefined, name: "" };
  }

  const adultsRaw =
    input.adults ?? input.guests; // guests is a legacy alias for adults
  const adults = parseClampedInt(
    adultsRaw === undefined || adultsRaw === null
      ? null
      : String(adultsRaw),
    1,
    1,
    10,
  );

  const children = parseClampedInt(
    input.children === undefined || input.children === null
      ? null
      : String(input.children),
    0,
    0,
    10,
  );

  const rooms = parseClampedInt(
    input.rooms === undefined || input.rooms === null
      ? null
      : String(input.rooms),
    1,
    1,
    5,
  );

  const nationality = normalizeNationality(input.nationality);

  const page = parseClampedInt(
    input.page === undefined || input.page === null ? null : String(input.page),
    1,
    1,
    Number.MAX_SAFE_INTEGER,
  );

  const pageSizeRaw =
    input.pageSize ?? input.page_size;
  const pageSize = parseClampedInt(
    pageSizeRaw === undefined || pageSizeRaw === null
      ? null
      : String(pageSizeRaw),
    10,
    1,
    100,
  );

  const checkIn =
    input.checkIn && isValidDate(input.checkIn) ? input.checkIn : "";
  const checkOut =
    input.checkOut && isValidDate(input.checkOut) ? input.checkOut : "";

  return {
    destination,
    checkIn,
    checkOut,
    adults,
    children,
    rooms,
    nationality,
    page,
    pageSize,
  };
}

/**
 * Validation errors for a HotelSearchState. Empty object means valid.
 */
export interface HotelSearchErrors {
  destination?: string;
  checkIn?: string;
  checkOut?: string;
  adults?: string;
  children?: string;
  rooms?: string;
  nationality?: string;
}

/**
 * Validate a HotelSearchState and return field-keyed error messages.
 * Pure â€” no side effects, no UI rendering.
 */
export function validateHotelSearch(
  state: HotelSearchState,
): HotelSearchErrors {
  const errors: HotelSearchErrors = {};

  if (!state.destination.name || !state.destination.name.trim()) {
    errors.destination = "Enter a destination to search.";
  }

  if (!state.checkIn) {
    errors.checkIn = "Choose your check-in date.";
  } else if (!isValidDate(state.checkIn)) {
    errors.checkIn = "Check-in must use the YYYY-MM-DD format.";
  }

  if (!state.checkOut) {
    errors.checkOut = "Choose your check-out date.";
  } else if (!isValidDate(state.checkOut)) {
    errors.checkOut = "Check-out must use the YYYY-MM-DD format.";
  }

  if (state.checkIn && state.checkOut && isValidDate(state.checkIn) && isValidDate(state.checkOut)) {
    if (state.checkOut <= state.checkIn) {
      errors.checkOut = "Check-out must be after check-in.";
    }
  }

  if (state.adults < 1 || state.adults > 10) {
    errors.adults = "Adults must be between 1 and 10.";
  }
  if (state.children < 0 || state.children > 10) {
    errors.children = "Children must be between 0 and 10.";
  }
  if (state.rooms < 1 || state.rooms > 5) {
    errors.rooms = "Rooms must be between 1 and 5.";
  }

  if (!ACCEPTED_ISO_CODES.has(state.nationality)) {
    errors.nationality = "Unsupported nationality.";
  }

  return errors;
}

/* ------------------------------------------------------------------ */
/* Convenience: build a search URL                                    */
/* ------------------------------------------------------------------ */

/** Build a `/hotels/search` URL with the canonical query string. */
export function buildHotelSearchUrl(state: HotelSearchState): string {
  const params = serializeHotelSearchParams(state);
  const query = params.toString();
  return query ? `/hotels/search?${query}` : "/hotels/search";
}

