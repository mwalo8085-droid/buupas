import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { getPaymentSettingsView, savePaymentSettings } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/** Admin: current payment settings. Passwords and secrets are never returned, only whether they are saved. */
export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ settings: await getPaymentSettingsView() });
});

/** Admin: change the payment method and/or credentials. Blank secret fields keep what is saved. */
export const PUT = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ settings: await savePaymentSettings(await readJson(request)) });
});
