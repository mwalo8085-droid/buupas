import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { api, created, readJson } from "@/server/http";
import { createTrainBooking } from "@/server/services/bookings";

export const POST = api(async (request: NextRequest) => {
  const session = await optionalUser(request);
  const body = await readJson(request);
  const idempotencyKey = request.headers.get("Idempotency-Key") ?? undefined;
  return created({ booking: await createTrainBooking(session?.user.id ?? null, body, idempotencyKey) });
});
