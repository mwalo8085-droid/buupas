import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { searchTrainTrips } from "@/server/services/train-trips";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const result = await searchTrainTrips({
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    date: params.get("date") ?? "",
    passengers: Number(params.get("passengers") ?? 1),
  });
  return json(result);
});
