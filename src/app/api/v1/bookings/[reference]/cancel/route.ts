import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { api, json, notFound } from "@/server/http";
import { cancelBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const POST = api<Context>(async (request: NextRequest, context) => {
  const session = await optionalUser(request);
  const { reference } = await context.params;
  const accessToken = request.headers.get("X-Access-Token") ?? undefined;
  try {
    const booking = await cancelBooking(reference, session?.user.id ?? null, accessToken);
    return json({ booking });
  } catch (error) {
    if (error instanceof Error && error.message.includes("not found")) {
      throw notFound("Booking not found.");
    }
    throw error;
  }
});
