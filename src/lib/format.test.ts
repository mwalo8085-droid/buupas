import { describe, expect, it } from "vitest";
import { normalizeOperatorLogoUrl } from "./format";

describe("normalizeOperatorLogoUrl", () => {
  it("expands filename-only values to /images/partners/{filename}.webp", () => {
    expect(normalizeOperatorLogoUrl("abuya")).toBe("/images/partners/abuya.webp");
    expect(normalizeOperatorLogoUrl("easycoach")).toBe("/images/partners/easycoach.webp");
    expect(normalizeOperatorLogoUrl("greenline")).toBe("/images/partners/greenline.webp");
  });

  it("preserves absolute HTTP/HTTPS URLs", () => {
    expect(normalizeOperatorLogoUrl("https://example.com/logo.png")).toBe(
      "https://example.com/logo.png",
    );
    expect(normalizeOperatorLogoUrl("http://example.com/logo.png")).toBe(
      "http://example.com/logo.png",
    );
  });

  it("preserves root-relative paths", () => {
    expect(normalizeOperatorLogoUrl("/assets/logo.png")).toBe("/assets/logo.png");
  });

  it("preserves already-prefixed /images/partners/ paths", () => {
    expect(normalizeOperatorLogoUrl("/images/partners/abuya.webp")).toBe(
      "/images/partners/abuya.webp",
    );
  });

  it("handles null and empty values safely", () => {
    expect(normalizeOperatorLogoUrl(null)).toBeNull();
    expect(normalizeOperatorLogoUrl("")).toBeNull();
  });
});
