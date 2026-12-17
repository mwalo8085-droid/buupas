import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clampSearchDate, maxSearchDate, todayValue } from "./format";
import { todayInNairobi } from "../server/time";

describe("search date helpers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 21:30 UTC on 31 Dec is already 1 Jan in Nairobi (UTC+3).
    vi.setSystemTime(new Date("2026-12-31T21:30:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("uses the Nairobi calendar date for 'today' on both client and server", () => {
    expect(todayValue()).toBe("2027-01-01");
    expect(todayInNairobi()).toBe("2027-01-01");
  });

  it("moves past dates up to today instead of failing", () => {
    expect(clampSearchDate("2026-12-31")).toBe("2027-01-01");
    expect(clampSearchDate("2020-05-05")).toBe("2027-01-01");
  });

  it("keeps valid dates, fixes malformed ones and caps far-future dates", () => {
    expect(clampSearchDate("2027-01-15")).toBe("2027-01-15");
    expect(clampSearchDate(undefined)).toBe("2027-01-01");
    expect(clampSearchDate("not-a-date")).toBe("2027-01-01");
    expect(clampSearchDate("2027-02-30")).toBe("2027-01-01");
    expect(clampSearchDate("2031-01-01")).toBe(maxSearchDate());
    expect(maxSearchDate()).toBe("2028-01-01");
  });

  it("never lets a return date fall before the onward date", () => {
    expect(clampSearchDate("2027-01-03", { min: "2027-01-10" })).toBe("2027-01-10");
  });
});
