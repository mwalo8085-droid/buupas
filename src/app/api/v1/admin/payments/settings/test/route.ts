import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { testPaymentSettings } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/** Admin: check the typed-in (or saved) FinoQ credentials and list the account's channels. Saves nothing. */
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ result: await testPaymentSettings(await readJson(request)) });
});
