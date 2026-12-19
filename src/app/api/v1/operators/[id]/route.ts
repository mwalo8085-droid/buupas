import type { NextRequest } from "next/server";
import { api, json, notFound, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  getOperator,
  updateOperator,
  deleteOperator,
  type UpdateOperatorInput,
} from "@/server/services/bus";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const operator = await getOperator(id);
  if (!operator) throw notFound("Operator not found.");
  return json({ operator });
});

export const PUT = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const operator = await updateOperator(id, body as UpdateOperatorInput);
  if (!operator) throw notFound("Operator not found.");
  return json({ operator });
});

export const PATCH = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const operator = await updateOperator(id, body as UpdateOperatorInput);
  if (!operator) throw notFound("Operator not found.");
  return json({ operator });
});

export const DELETE = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  await deleteOperator(id);
  return json({ ok: true });
});
