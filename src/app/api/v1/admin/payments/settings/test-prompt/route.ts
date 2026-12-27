import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { publicOrigin } from "@/server/origin";
import { sendTestPrompt } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/** Admin: send a real M-Pesa prompt for a small amount (no booking) and see exactly what FinoQ answers. */
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ result: await sendTestPrompt(await readJson(request), publicOrigin(request)) });
});
