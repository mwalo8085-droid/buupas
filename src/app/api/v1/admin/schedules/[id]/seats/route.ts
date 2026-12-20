import type { NextRequest } from "next/server";
import { api, badRequest, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { blockSeatsByPercent, getSeatBlocks, setBlockedSeats } from "@/server/services/seat-blocks";

type Context = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

/** Which seats of this schedule an admin has blocked (applies to every day). */
export const GET = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  return json({ seatMap: await getSeatBlocks(id) });
});

/** Blocks exactly the listed seats. An empty list releases every block. */
export const PUT = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  return json({ seatMap: await setBlockedSeats(id, body.seats) });
});

/** `{ action: "percent", percent }` blocks that share of seats, spread out evenly. `{ action: "clear" }` releases all. */
export const POST = api<Context>(async (request: NextRequest, context) => {
  await requireAdmin(request);
  const { id } = await context.params;
  const body = await readJson(request);
  if (body.action === "clear") return json({ seatMap: await setBlockedSeats(id, []) });
  if (body.action === "percent") return json({ seatMap: await blockSeatsByPercent(id, body.percent) });
  throw badRequest('"action" must be "percent" or "clear".', { field: "action" });
});
