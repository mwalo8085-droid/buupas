import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { getBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const GET = api<Context>(async (request: NextRequest, context) => {
  const session = await optionalUser(request);
  const { reference } = await context.params;
  return json({ booking: await getBooking(reference, session?.user.id ?? null) });
});
