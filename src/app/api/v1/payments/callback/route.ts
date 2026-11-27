import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { assertWebhookSecret, handleCallback } from "@/server/services/payments";

export const POST = api(async (request: NextRequest) => {
  assertWebhookSecret(request.headers.get("x-buupass-signature"));
  const body = await readJson(request);
  return json({ payment: handleCallback(body) });
});
