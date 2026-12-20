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

/** The page's H1. */
export function routeHeading(route: Pick<RouteCopyInput, "originName" | "destinationName">): string {
  return `Bus tickets from ${route.originName} to ${route.destinationName}`;
}

/** Used as an absolute title (the brand is already in it). */
export function routeTitle(route: Pick<RouteCopyInput, "originName" | "destinationName">): string {
  return `Bus Tickets from ${route.originName} to ${route.destinationName} | Book Online – BuuPass`;
}

export function routeDescription(route: RouteCopyInput): string {
  const fare =
    route.fromPriceCents > 0 ? `, from ${formatMoney(route.fromPriceCents, route.currency)}` : "";
  return truncate(
    `Compare available buses, departure times and ticket prices from ${route.originName} to ${route.destinationName}${fare}. Find your journey and book your bus ticket online with BuuPass.`,
    160,
  );
}

/** "9:00 AM" from a stored "09:00" departure time. */
export function formatDepartureTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export type Faq = { question: string; answer: string };

export function routeFaq(
  route: RouteCopyInput,
  operatorNames: string[],
  departureTimes: string[] = [],
): Faq[] {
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

  if (departureTimes.length > 0) {
    faq.push({
      question: `What time do buses leave ${from} for ${to}?`,
      answer: `Scheduled departures from ${from} to ${to} are at ${joinNames(
        departureTimes.map(formatDepartureTime),
      )}. Which of these have seats left depends on the date you travel, so choose your date above to see what is available.`,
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
