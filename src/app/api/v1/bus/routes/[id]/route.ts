
import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getRoute,
  updateRoute,
  deleteRoute,
  type UpdateRouteInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);

  const { id } = await context.params;
  const route = await getRoute(id);

  if (!route) throw notFound("Route not found.");

  return json({ route });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);

  const { id } = await context.params;
  const body = await readJson(request);
  const route = await updateRoute(id, body as UpdateRouteInput);

  if (!route) throw notFound("Route not found.");

  return json({ route });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);

  const { id } = await context.params;
  const body = await readJson(request);
  const route = await updateRoute(id, body as UpdateRouteInput);

  if (!route) throw notFound("Route not found.");

  return json({ route });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);

  const { id } = await context.params;
  await deleteRoute(id);

  return json({ ok: true });
});
