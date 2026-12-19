import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getTrainRoute,
  updateTrainRoute,
  deleteTrainRoute,
  type UpdateTrainRouteInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const route = await getTrainRoute(id);
  if (!route) throw notFound("Route not found.");
  return json({ route });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const route = await updateTrainRoute(id, body as UpdateTrainRouteInput);
  if (!route) throw notFound("Route not found.");
  return json({ route });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const route = await updateTrainRoute(id, body as UpdateTrainRouteInput);
  if (!route) throw notFound("Route not found.");
  return json({ route });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteTrainRoute(id);
  return json({ ok: true });
});
