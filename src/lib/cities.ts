import { busApi } from "@/lib/api";
import type { City } from "@/types/api";

const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

/** The existing city with this name (ignoring case and spacing), if any. */
export function findCityByName(cities: City[], name: string): City | undefined {
  const wanted = normalise(name);
  return wanted ? cities.find((city) => normalise(city.name) === wanted) : undefined;
}

/**
 * Turns a city name an administrator typed into a city id. An existing city is reused; a new name
 * is added to the database first. `created` tells the caller to add it to its local list.
 */
export async function resolveCity(cities: City[], name: string): Promise<{ city: City; created: boolean }> {
  const existing = findCityByName(cities, name);
  if (existing) return { city: existing, created: false };
  return await busApi.createCity({ name });
}
