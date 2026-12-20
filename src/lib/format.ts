/** Display helpers shared by the API-connected screens. */

export function formatMoney(cents: number, currency = "KES") {
  const prefix = currency === "KES" ? "KES" : currency;
  return `${prefix} ${Math.round(cents / 100).toLocaleString("en-KE")}`;
}

export function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-KE", options ?? { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  );
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return `${hours}h${remaining ? ` ${remaining}m` : ""}`;
}

export function todayValue() {
  // The API validates travel dates in Africa/Nairobi, so anchors must match it
  // rather than the visitor's local timezone.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function addDaysValue(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day + days, 12);
  const nextYear = date.getFullYear();
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

/** The API accepts travel dates from today (Nairobi) up to this many days ahead. */
export const MAX_ADVANCE_DAYS = 365;

export function maxSearchDate(today = todayValue()) {
  return addDaysValue(today, MAX_ADVANCE_DAYS);
}

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/**
 * Turns whatever is in the URL into a date the API will accept: missing or malformed values become
 * the minimum, past dates move up to the minimum and far-future dates move down to the maximum.
 * This keeps stale bookmarks, old tabs and visitors in other timezones from hitting an error page.
 */
export function clampSearchDate(
  value: string | null | undefined,
  options: { min?: string; max?: string } = {},
) {
  const min = options.min ?? todayValue();
  const max = options.max ?? maxSearchDate();
  const candidate = value?.trim();
  if (!candidate || !isRealDate(candidate)) return min;
  if (candidate < min) return min;
  if (candidate > max) return max;
  return candidate;
}

export function nightsBetween(checkIn: string, checkOut: string) {
  return Math.max(1, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000));
}

export function plural(count: number, singular: string, pluralForm?: string) {
  return `${count} ${count === 1 ? singular : pluralForm ?? `${singular}s`}`;
}

const PARTNER_LOGOS_PREFIX = "/images/partners/";

/**
 * Normalize an operator logo URL for rendering.
 *
 * Operator logos are stored as filename-only values (e.g. "abuya") by
 * OperatorLogoSelector. Filename-only values are expanded to
 * /images/partners/{filename}.webp. Absolute HTTP/HTTPS URLs and
 * root-relative paths (including already-prefixed /images/partners/
 * paths) are returned unchanged. Null or empty values return null.
 */
export function normalizeOperatorLogoUrl(logoUrl: string | null): string | null {
  if (!logoUrl) return null;
  if (/^https?:\/\//i.test(logoUrl)) return logoUrl;
  if (logoUrl.startsWith("/")) {
    // A path like "/buses/bluenile" is a page, not an image: showing it produces a broken
    // picture, so treat anything without an image extension as "no logo".
    return /\.(png|jpe?g|webp|svg|gif|avif)(\?.*)?$/i.test(logoUrl) ? logoUrl : null;
  }
  return `${PARTNER_LOGOS_PREFIX}${logoUrl}.webp`;
}

