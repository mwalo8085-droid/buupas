import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  listOperators,
  createOperator,
  type OperatorFilters,
  type CreateOperatorInput,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: OperatorFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const status = params.get("status")?.trim();
  if (status) filters.status = status as OperatorFilters["status"];

  const sortBy = params.get("sortBy")?.trim();
  if (sortBy) filters.sortBy = sortBy as OperatorFilters["sortBy"];

  const sortDir = params.get("sortDir")?.trim();
  if (sortDir) filters.sortDir = sortDir as OperatorFilters["sortDir"];

  return json({ operators: await listOperators(filters) });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const operator = await createOperator(body as CreateOperatorInput);
  return created({ operator });
});

