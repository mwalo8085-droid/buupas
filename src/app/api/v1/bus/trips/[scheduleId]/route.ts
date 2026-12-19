import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { getTrip } from "@/server/services/bus";

type Context = { params: Promise<{ scheduleId: string }> };

export const dynamic = "force-dynamic";

export const GET = api<Context>(async (request: NextRequest, context) => {
  const { scheduleId } = await context.params;
  const date = request.nextUrl.searchParams.get("date") ?? "";
  const trip = await getTrip(scheduleId, date);
  return json({ trip });
});
