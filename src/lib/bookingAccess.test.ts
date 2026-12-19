import { describe, expect, it } from "vitest";
import { bookingHref } from "./bookingAccess";

describe("bookingHref", () => {
  it("carries the guest token in the link so it works on any device", () => {
    expect(bookingHref("BP-A1B2C3D4E5", "bpt_abc123")).toBe("/bookings/BP-A1B2C3D4E5?t=bpt_abc123");
  });

  it("falls back to the plain link for signed-in customers", () => {
    expect(bookingHref("BP-A1B2C3D4E5")).toBe("/bookings/BP-A1B2C3D4E5");
    expect(bookingHref("BP-A1B2C3D4E5", null)).toBe("/bookings/BP-A1B2C3D4E5");
  });
});
