import { describe, expect, it } from "vitest";
import { routeDescription, routeFaq, routeTitle, type RouteCopyInput } from "./seo-copy";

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
    expect(routeTitle(route)).toBe("Nairobi to Kisumu Bus Tickets – Book Online");
  });

  it("keeps the description inside a search-result length", () => {
    const description = routeDescription(route);
    expect(description.length).toBeLessThanOrEqual(155);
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

  it("skips the operators question when none are known", () => {
    const faq = routeFaq({ ...route, operatorCount: 0 }, []);
    expect(faq.some((item) => item.question.includes("companies"))).toBe(false);
  });
});
