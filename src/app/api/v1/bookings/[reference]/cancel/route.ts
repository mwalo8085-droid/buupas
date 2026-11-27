import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { cancelBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const POST = api<Context>(async (request: NextRequest, context) => {
  const session = requireUser(request);
  const { reference } = await context.params;
  return json({ booking: cancelBooking(reference, session.user.id) });
});
