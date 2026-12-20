import { describe, expect, it } from "vitest";
import {
  formatDepartureTime,
  routeDescription,
  routeFaq,
  routeHeading,
  routeTitle,
  type RouteCopyInput,
} from "./seo-copy";

const route: RouteCopyInput = {
  originName: "Nairobi",
  destinationName: "Kisumu",
  distanceKm: 350,
  durationMin: 390,
  fromPriceCents: 160000,
  currency: "KES",
  operatorCount: 3,
};

describe("route page copy", () => {
  it("puts the route and the booking intent in the title", () => {
    expect(routeTitle(route)).toBe("Bus Tickets from Nairobi to Kisumu | Book Online – BuuPass");
    expect(routeHeading(route)).toBe("Bus tickets from Nairobi to Kisumu");
  });

  it("keeps the description inside a search-result length", () => {
    const description = routeDescription(route);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).toContain("Nairobi to Kisumu");
    expect(description).toContain("KES 1,600");
  });

  it("builds FAQs from the real route data", () => {
    const faq = routeFaq(route, ["Easy Coach", "Mash East Africa", "Modern Coast"]);
    expect(faq.map((item) => item.question)).toContain("Which bus companies travel from Nairobi to Kisumu?");
    expect(faq.find((item) => item.question.includes("How long"))?.answer).toContain("6h 30m");
    expect(faq.find((item) => item.question.includes("companies"))?.answer).toContain(
      "Easy Coach, Mash East Africa and Modern Coast",
    );
  });

  it("answers departure-time questions from real schedules only", () => {
    const withTimes = routeFaq(route, ["Easy Coach"], ["07:30", "21:00"]);
    const answer = withTimes.find((item) => item.question.startsWith("What time"))?.answer ?? "";
    expect(answer).toContain("7:30 AM and 9:00 PM");
    expect(routeFaq(route, ["Easy Coach"]).some((item) => item.question.startsWith("What time"))).toBe(false);
    expect(formatDepartureTime("00:15")).toBe("12:15 AM");
    expect(formatDepartureTime("12:00")).toBe("12:00 PM");
  });

  it("skips the operators question when none are known", () => {
    const faq = routeFaq({ ...route, operatorCount: 0 }, []);
    expect(faq.some((item) => item.question.includes("companies"))).toBe(false);
  });
});
