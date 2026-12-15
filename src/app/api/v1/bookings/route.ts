import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { listBookings } from "@/server/services/bookings";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  const status = request.nextUrl.searchParams.get("status") ?? undefined;
  return json({ bookings: await listBookings(session.user.id, status) });
});

