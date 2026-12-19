import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getBus,
  updateBus,
  deleteBus,
  type UpdateBusInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const bus = await getBus(id);
  if (!bus) throw notFound("Bus not found.");
  return json({ bus });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const bus = await updateBus(id, body as UpdateBusInput);
  if (!bus) throw notFound("Bus not found.");
  return json({ bus });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const bus = await updateBus(id, body as UpdateBusInput);
  if (!bus) throw notFound("Bus not found.");
  return json({ bus });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteBus(id);
  return json({ ok: true });
});
