import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getTrainStation,
  updateTrainStation,
  deleteTrainStation,
  type UpdateTrainStationInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const station = await getTrainStation(id);
  if (!station) throw notFound("Station not found.");
  return json({ station });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const station = await updateTrainStation(id, body as UpdateTrainStationInput);
  if (!station) throw notFound("Station not found.");
  return json({ station });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const station = await updateTrainStation(id, body as UpdateTrainStationInput);
  if (!station) throw notFound("Station not found.");
  return json({ station });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteTrainStation(id);
  return json({ ok: true });
});
