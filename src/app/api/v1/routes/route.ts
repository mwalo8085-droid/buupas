import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  createRoute,
  listRoutes,
  type CreateRouteInput,
  type RouteFilters,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

// Admin: list bus routes (used to pick a route when creating a trip).
export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: RouteFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const status = params.get("status")?.trim();
  if (status) filters.status = status as RouteFilters["status"];

  return json({ routes: await listRoutes(filters) });
});

// Admin: add a new city-to-city route so trips can be scheduled on it.
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const route = await createRoute(body as CreateRouteInput);
  return created({ route });
});
