import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { getBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const GET = api<Context>(async (request: NextRequest, context) => {
  const session = requireUser(request);
  const { reference } = await context.params;
  return json({ booking: getBooking(reference, session.user.id) });
});
