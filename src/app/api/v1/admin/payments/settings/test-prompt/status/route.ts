import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { checkTestPrompt } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/** Admin: where a test prompt stands, with what each of FinoQ's lookups says. */
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ status: await checkTestPrompt(await readJson(request)) });
});
