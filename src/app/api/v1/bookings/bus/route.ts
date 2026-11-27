import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, created, readJson } from "@/server/http";
import { createBusBooking } from "@/server/services/bookings";

export const POST = api(async (request: NextRequest) => {
  const session = requireUser(request);
  const body = await readJson(request);
  return created({ booking: createBusBooking(session.user.id, body) });
});
