import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  listSchedules,
  createSchedule,
  type ScheduleFilters,
  type CreateScheduleInput,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: ScheduleFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const routeId = params.get("routeId")?.trim();
  if (routeId) filters.routeId = routeId;

  const operatorId = params.get("operatorId")?.trim();
  if (operatorId) filters.operatorId = operatorId;

  const busId = params.get("busId")?.trim();
  if (busId) filters.busId = busId;

  const status = params.get("status")?.trim();
  if (status) filters.status = status as ScheduleFilters["status"];

  const sortBy = params.get("sortBy")?.trim();
  if (sortBy) filters.sortBy = sortBy as ScheduleFilters["sortBy"];

  const sortDir = params.get("sortDir")?.trim();
  if (sortDir) filters.sortDir = sortDir as ScheduleFilters["sortDir"];

  return json({ schedules: await listSchedules(filters) });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const schedule = await createSchedule(body as CreateScheduleInput);
  return created({ schedule });
});

