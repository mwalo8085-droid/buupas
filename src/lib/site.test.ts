import { describe, expect, it } from "vitest";
import { absoluteUrl, parseRouteSlug, routeSlug, slugify, titleCaseSlug, truncate, SITE_URL } from "./site";

describe("site helpers", () => {
  it("never uses a preview host as the canonical origin", () => {
    expect(SITE_URL).not.toContain("vercel.app");
    expect(SITE_URL.startsWith("https://")).toBe(true);
  });

  it("builds absolute urls on the canonical host", () => {
    expect(absoluteUrl("/buses")).toBe(`${SITE_URL}/buses`);
    // Home has no trailing slash, so canonical, sitemap and JSON-LD all agree.
    expect(absoluteUrl()).toBe(SITE_URL);
    expect(absoluteUrl("/")).toBe(SITE_URL);
  });

  it("round-trips route slugs", () => {
    expect(routeSlug("nairobi", "kisumu")).toBe("nairobi-to-kisumu");
    expect(parseRouteSlug("nairobi-to-kisumu")).toEqual({ from: "nairobi", to: "kisumu" });
  });

  it("parses multi-word city ids and encoded names", () => {
    expect(parseRouteSlug("dar-es-salaam-to-nairobi")).toEqual({ from: "dar-es-salaam", to: "nairobi" });
    expect(parseRouteSlug("Dar%20es%20Salaam-to-Nairobi")).toEqual({ from: "Dar es Salaam", to: "Nairobi" });
  });

  it("rejects slugs that are not a route", () => {
    expect(parseRouteSlug("nairobi")).toBeNull();
    expect(parseRouteSlug("-to-kisumu")).toBeNull();
  });

  it("makes clean URL slugs from messy operator data", () => {
    expect(slugify("BLUENILE")).toBe("bluenile");
    expect(slugify("Greenline safaris")).toBe("greenline-safaris");
    expect(slugify(" Mash & Co. ")).toBe("mash-and-co");
    expect(titleCaseSlug("dar-es-salaam")).toBe("Dar Es Salaam");
  });

  it("truncates on a word boundary", () => {
    const text = "Book bus tickets across Kenya at the best fares with BuuPass. ".repeat(6);
    const out = truncate(text, 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith("…")).toBe(true);
  });
});
