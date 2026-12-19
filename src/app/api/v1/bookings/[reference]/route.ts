import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { getBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const GET = api<Context>(async (request: NextRequest, context) => {
  const session = await optionalUser(request);
  const { reference } = await context.params;
  const accessToken = request.headers.get("X-Access-Token") ?? undefined;
  return json({ booking: await getBooking(reference, session?.user.id ?? null, accessToken) });
});
