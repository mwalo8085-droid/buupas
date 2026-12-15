import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { api, created, readJson } from "@/server/http";
import { createHotelBooking } from "@/server/services/bookings";

export const POST = api(async (request: NextRequest) => {
  const session = await optionalUser(request);
  const body = await readJson(request);
  return created({ booking: await createHotelBooking(session?.user.id ?? null, body) });
});

