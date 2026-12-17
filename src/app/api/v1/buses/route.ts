import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listBuses, createBus, type BusFilters, type CreateBusInput } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: BusFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const operatorId = params.get("operatorId")?.trim();
  if (operatorId) filters.operatorId = operatorId;

  const status = params.get("status")?.trim();
  if (status) filters.status = status as BusFilters["status"];

  const busType = params.get("busType")?.trim();
  if (busType) filters.busType = busType;

  const sortBy = params.get("sortBy")?.trim();
  if (sortBy) filters.sortBy = sortBy as BusFilters["sortBy"];

  const sortDir = params.get("sortDir")?.trim();
  if (sortDir) filters.sortDir = sortDir as BusFilters["sortDir"];

  return json({ buses: await listBuses(filters) });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const bus = await createBus(body as CreateBusInput);
  return created({ bus });
});
