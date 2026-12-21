import type { NextRequest } from "next/server";
import { api, created, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { createCity, listCities } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const query = params.get("query") ?? "";
  const cities = await listCities(query, 100);
  return json({ cities });
});

/** Admin: add a city by name (or get the existing one with that name). */
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const result = await createCity(body);
  return result.created ? created(result) : json(result);
});
