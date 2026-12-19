import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getTrain,
  updateTrain,
  deleteTrain,
  type UpdateTrainInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const train = await getTrain(id);
  if (!train) throw notFound("Train not found.");
  return json({ train });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const train = await updateTrain(id, body as UpdateTrainInput);
  if (!train) throw notFound("Train not found.");
  return json({ train });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const train = await updateTrain(id, body as UpdateTrainInput);
  if (!train) throw notFound("Train not found.");
  return json({ train });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteTrain(id);
  return json({ ok: true });
});
