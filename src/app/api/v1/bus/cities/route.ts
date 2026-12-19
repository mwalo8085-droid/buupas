
import type { NextRequest } from "next/server";
import { api, json, queryInt } from "@/server/http";
import { listCities } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const query = params.get("q") ?? "";
  const limit = queryInt(params, "limit", 20);
  const cities = await listCities(query, Number.isNaN(limit) ? 20 : limit);

  return json({ cities });
});
