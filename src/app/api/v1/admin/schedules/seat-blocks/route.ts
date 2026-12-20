import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listSeatBlockCounts } from "@/server/services/seat-blocks";

export const dynamic = "force-dynamic";

/** `{ counts: { [scheduleId]: blockedSeats } }` for the admin schedules list. */
export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ counts: await listSeatBlockCounts() });
});
