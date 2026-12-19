import type { NextRequest } from "next/server";
import { api, json, notFound } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { getAdminBooking } from "@/server/services/bookings";

type Context = { params: Promise<{ reference: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request, context) => {
  await requireAdmin(request);
  const { reference } = await context.params;
  const booking = await getAdminBooking(reference);
  if (!booking) throw notFound("Booking not found.");
  return json({ booking });
});
