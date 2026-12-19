import type { NextRequest } from "next/server";
import { api, json, created, queryInt, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { searchHotels, createHotel, type CreateHotelInput } from "@/server/services/hotels";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  return json(
    await searchHotels({
      destination: params.get("destination"),
      checkIn: params.get("checkIn"),
      checkOut: params.get("checkOut"),
      rooms: queryInt(params, "rooms", 1),
      adults: queryInt(params, "adults", 1),
      children: queryInt(params, "children", 0),
    }),
  );
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const hotel = await createHotel(body as CreateHotelInput);
  return created({ hotel });
});
