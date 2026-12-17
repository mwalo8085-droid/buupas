import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  listTrainSchedules,
  createTrainSchedule,
  type TrainFilters,
  type TrainSchedule,
} from "@/server/services/bus";
export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: TrainFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const routeId = params.get("routeId")?.trim();
  if (routeId) filters.routeId = routeId;

  const operatorId = params.get("operatorId")?.trim();
  if (operatorId) filters.operatorId = operatorId;

  const trainId = params.get("trainId")?.trim();
  if (trainId) filters.trainId = trainId;

  const status = params.get("status")?.trim();
  if (status) filters.status = status as TrainFilters["status"];

  const sortBy = params.get("sortBy")?.trim();
  if (sortBy) filters.sortBy = sortBy as TrainFilters["sortBy"];

  const sortDir = params.get("sortDir")?.trim();
  if (sortDir) filters.sortDir = sortDir as TrainFilters["sortDir"];

  return json({ schedules: await listTrainSchedules(filters) });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const schedule = await createTrainSchedule(
    body as {
      routeId: string;
      operatorId: string;
      departTime: string;
      arrivalTime: string;
      durationMin?: number;
      priceCents?: number;
      currency?: string;
      trainClass?: string;
      totalSeats?: number;
      amenities?: string[];
      trainId?: string;
      status?: TrainSchedule["status"];
    },
  );
  return created({ schedule });
});
