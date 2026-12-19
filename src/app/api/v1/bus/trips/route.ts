import type { NextRequest } from "next/server";
import { api, badRequest, json, queryInt } from "@/server/http";
import { searchTrips } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const from = params.get("from")?.trim();
  const to = params.get("to")?.trim();

  if (!from || !to) {
    throw badRequest('"from" and "to" are required, for example: ?from=Nairobi&to=Mombasa', {
      field: !from ? "from" : "to",
    });
  }

  return json(
    await searchTrips({
      from,
      to,
      date: params.get("date") ?? "",
      passengers: queryInt(params, "passengers", 1),
    }),
  );
});
