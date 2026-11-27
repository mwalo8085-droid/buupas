import type { NextRequest } from "next/server";
import { api, json, queryInt } from "@/server/http";
import { searchHotels } from "@/server/services/hotels";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  return json(
    searchHotels({
      destination: params.get("destination"),
      checkIn: params.get("checkIn"),
      checkOut: params.get("checkOut"),
      rooms: queryInt(params, "rooms", 1),
      adults: queryInt(params, "adults", 1),
      children: queryInt(params, "children", 0),
    }),
  );
});
