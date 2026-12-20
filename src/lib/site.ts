/**
 * Single source of truth for the public identity of the site. Everything that emits an absolute
 * URL (canonical tags, sitemap, robots.txt, structured data, social cards) goes through here, so
 * the whole site always agrees on one canonical host.
 */
export const SITE_NAME = "BuuPass";
export const DEFAULT_SITE_URL = "https://www.buupass.site";

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      // Preview/deployment URLs must never become canonical, or Google would index them
      // as duplicates of the real site.
      const isPreview = url.hostname.endsWith(".vercel.app") || url.hostname === "localhost";
      if (!isPreview) return url.origin;
    } catch {
      // fall through to the default
    }
  }
  return DEFAULT_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();

export const SOCIAL_PROFILES = [
  "https://www.facebook.com/BuuPass/",
  "https://www.instagram.com/buupass/",
  "https://twitter.com/buupass",
];

/**
 * Absolute URL on the canonical host. The home page is always returned without a trailing slash
 * so the canonical tag, the sitemap and structured data all spell it the same way.
 */
export function absoluteUrl(path = "/"): string {
  const url = new URL(path, SITE_URL);
  if (url.pathname === "/" && !url.search && !url.hash) return url.origin;
  return url.toString();
}

/** `Greenline Safaris` / `BLUENILE` -> `greenline-safaris` / `bluenile`. Safe for URLs. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** `nairobi` / `dar-es-salaam` -> `Nairobi` / `Dar Es Salaam`; only used when the database has no name. */
export function titleCaseSlug(value: string): string {
  return value
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** `/buses/nairobi-to-kisumu` style slug built from city ids. */
export function routeSlug(originId: string, destinationId: string): string {
  return `${originId}-to-${destinationId}`;
}

export function routePath(originId: string, destinationId: string): string {
  return `/buses/${routeSlug(originId, destinationId)}`;
}

/** Splits `nairobi-to-kisumu` (or an encoded `Nairobi-to-Kisumu`) into its two city terms. */
export function parseRouteSlug(slug: string): { from: string; to: string } | null {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // keep the raw value
  }
  const parts = decoded.split(/-to-/i);
  const from = parts[0]?.trim();
  const to = parts[1]?.trim();
  if (!from || !to) return null;
  return { from, to };
}

/** Trim to a search-result friendly length without cutting a word in half. */
export function truncate(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 60 ? cut.slice(0, lastSpace) : cut).replace(/[ ,.;:-]+$/, "")}…`;
}
