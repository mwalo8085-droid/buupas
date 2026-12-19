import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  listRoutes,
  type RouteFilters,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);

  const params = request.nextUrl.searchParams;

  const rawStatus = params.get("status");
  const rawSortBy = params.get("sortBy");
  const rawSortDir = params.get("sortDir");

  const filters: RouteFilters = {
    query: params.get("query") ?? undefined,
    status:
      rawStatus === "active" || rawStatus === "inactive"
        ? rawStatus
        : undefined,
    sortBy: [
      "name",
      "origin",
      "destination",
      "status",
      "created_at",
    ].includes(rawSortBy ?? "")
      ? (rawSortBy as RouteFilters["sortBy"])
      : undefined,
    sortDir:
      rawSortDir === "asc" || rawSortDir === "desc"
        ? rawSortDir
        : undefined,
  };

  const routes = await listRoutes(filters);

  return json({ routes });
});