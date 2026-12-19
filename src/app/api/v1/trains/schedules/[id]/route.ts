import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getTrainSchedule,
  updateTrainSchedule,
  deleteTrainSchedule,
  type UpdateTrainScheduleInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const schedule = await getTrainSchedule(id);
  if (!schedule) throw notFound("Schedule not found.");
  return json({ schedule });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const schedule = await updateTrainSchedule(id, body as UpdateTrainScheduleInput);
  if (!schedule) throw notFound("Schedule not found.");
  return json({ schedule });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const schedule = await updateTrainSchedule(id, body as UpdateTrainScheduleInput);
  if (!schedule) throw notFound("Schedule not found.");
  return json({ schedule });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteTrainSchedule(id);
  return json({ ok: true });
});
