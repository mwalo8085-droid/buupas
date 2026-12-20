import type { NextRequest } from "next/server";
import { api, badRequest, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { blockSeatsByPercent, getSeatMap, setBlockedSeats } from "@/server/services/seat-blocks";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

/** Seat map for one trip and date: which seats are free, blocked by an admin, held or booked. */
export const GET = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const date = request.nextUrl.searchParams.get("date") ?? "";
  return json({ seatMap: await getSeatMap(id, date) });
});

/** Blocks exactly the listed seats (admin picks them). An empty list releases every admin block. */
export const PUT = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  return json({ seatMap: await setBlockedSeats(id, String(body.date ?? ""), body.seats) });
});

/** `{ date, action: "percent", percent }` fills the bus to a percentage, spread out evenly. */
export const POST = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  const date = String(body.date ?? "");
  if (body.action === "clear") return json({ seatMap: await setBlockedSeats(id, date, []) });
  if (body.action === "percent") return json({ seatMap: await blockSeatsByPercent(id, date, body.percent) });
  throw badRequest('"action" must be "percent" or "clear".', { field: "action" });
});
