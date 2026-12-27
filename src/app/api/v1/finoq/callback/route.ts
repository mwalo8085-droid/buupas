import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { handleFinoqCallback } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/**
 * FinoQ posts here when a customer finishes (or abandons) the M-Pesa prompt. The address carries a
 * signed token that only this server can issue, so it cannot be forged by guessing the payment id.
 */
export const POST = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // An unreadable body is handled by asking FinoQ directly.
  }
  await handleFinoqCallback(params.get("p") ?? "", params.get("t"), body);
  return json({ received: true });
});
