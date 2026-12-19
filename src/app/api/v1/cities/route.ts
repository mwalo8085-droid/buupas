
import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { listCities } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const query = params.get("query") ?? "";
  const cities = await listCities(query, 100);
  return json({ cities });
});
