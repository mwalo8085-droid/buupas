import type { NextRequest } from "next/server";
import { api, json, queryInt } from "@/server/http";
import { getHotel } from "@/server/services/hotels";

type Context = { params: Promise<{ slug: string }> };

export const GET = api<Context>(async (request: NextRequest, context) => {
  const { slug } = await context.params;
  const params = request.nextUrl.searchParams;
  return json({
    hotel: await getHotel(slug, {
      checkIn: params.get("checkIn"),
      checkOut: params.get("checkOut"),
      rooms: queryInt(params, "rooms", 1),
      adults: queryInt(params, "adults", 1),
      children: queryInt(params, "children", 0),
    }),
  });
});
