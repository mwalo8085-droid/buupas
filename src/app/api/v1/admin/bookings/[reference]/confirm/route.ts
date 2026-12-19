import type { NextRequest } from "next/server";
import { api, json, notFound } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { confirmAdminBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const dynamic = "force-dynamic";

export const POST = api<Context>(async (request, context) => {
  const session = await requireAdmin(request);
  const { reference } = await context.params;
  try {
    const booking = await confirmAdminBooking(reference, session.user.id ?? null);
    return json({ booking });
  } catch (error) {
    if (error instanceof Error && error.message.includes("not found")) {
      throw notFound("Booking not found.");
    }
    throw error;
  }
});
