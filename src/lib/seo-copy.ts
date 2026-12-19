import { formatDuration, formatMoney } from "./format";
import { truncate } from "./site";

/** The few route fields the page copy needs, so this stays pure and easy to test. */
export type RouteCopyInput = {
  originName: string;
  destinationName: string;
  distanceKm: number | null;
  durationMin: number;
  fromPriceCents: number;
  currency: string;
  operatorCount: number;
};

export function routeHeading(route: Pick<RouteCopyInput, "originName" | "destinationName">): string {
  return `${route.originName} to ${route.destinationName} Bus Tickets`;
}

export function routeTitle(route: Pick<RouteCopyInput, "originName" | "destinationName">): string {
  return `${routeHeading(route)} – Book Online`;
}

export function routeDescription(route: RouteCopyInput): string {
  const companies =
    route.operatorCount > 0
      ? ` Compare ${route.operatorCount} bus ${route.operatorCount === 1 ? "company" : "companies"},`
      : "";
  const fare = ` fares from ${formatMoney(route.fromPriceCents, route.currency)},`;
  const duration = ` about ${formatDuration(route.durationMin)} on the road.`;
  return truncate(
    `Book ${route.originName} to ${route.destinationName} bus tickets online.${companies}${fare}${duration} Choose your seat in minutes, no account needed.`,
  );
}

export type Faq = { question: string; answer: string };

export function routeFaq(route: RouteCopyInput, operatorNames: string[]): Faq[] {
  const { originName: from, destinationName: to } = route;
  const faq: Faq[] = [
    {
      question: `How long does the bus from ${from} to ${to} take?`,
      answer: `The bus from ${from} to ${to} takes about ${formatDuration(route.durationMin)}${
        route.distanceKm ? ` to cover roughly ${route.distanceKm} km` : ""
      }. Exact departure and arrival times depend on the bus company and the departure you choose.`,
    },
    {
      question: `How much is a bus ticket from ${from} to ${to}?`,
      answer: `Bus tickets from ${from} to ${to} start from ${formatMoney(route.fromPriceCents, route.currency)}. The final fare depends on the bus company and bus class, and you can compare every option before you book.`,
    },
  ];

  if (operatorNames.length > 0) {
    faq.push({
      question: `Which bus companies travel from ${from} to ${to}?`,
      answer: `You can currently book ${from} to ${to} with ${joinNames(operatorNames)}.`,
    });
  }

  faq.push({
    question: "Do I need an account to book a bus ticket?",
    answer:
      "No. You can book as a guest: pick your seat, enter your name and phone number, and you are done. You do not need to sign up or log in.",
  });

  return faq;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
