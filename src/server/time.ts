export const NAIROBI_TIMEZONE = "Africa/Nairobi";

const DAY_MS = 86_400_000;

/** Current calendar date in Nairobi (YYYY-MM-DD). */
export function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return new Date(parsed.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / DAY_MS);
}

/** Builds UTC instants for a Nairobi-local travel date and departure time. */
export function tripInstants(
  travelDate: string,
  departTime: string,
  durationMin: number,
): { departureAt: string; arrivalAt: string } {
  const departure = new Date(`${travelDate}T${departTime}:00+03:00`);
  const arrival = new Date(departure.getTime() + durationMin * 60_000);
  return { departureAt: departure.toISOString(), arrivalAt: arrival.toISOString() };
}

