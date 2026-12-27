import type { NextRequest } from "next/server";
import { optionalUser } from "@/server/auth";
import { badRequest, api, created, json, readJson } from "@/server/http";
import { publicOrigin } from "@/server/origin";
import { getMpesaPaymentStatus, startMpesaPayment } from "@/server/services/payment-gateway";

type Context = { params: Promise<{ reference: string }> };

export const dynamic = "force-dynamic";

/** Sends the M-Pesa prompt for a pending booking. Same access rules as viewing the booking. */
export const POST = api<Context>(async (request: NextRequest, context) => {
  const session = await optionalUser(request);
  const { reference } = await context.params;
  const body = await readJson(request);
  const payment = await startMpesaPayment({
    reference,
    userId: session?.user.id ?? null,
    accessToken: request.headers.get("X-Access-Token"),
    phone: body.phone,
    origin: publicOrigin(request),
  });
  return created({ payment });
});

/** Where a prompt stands; also asks the gateway if the callback has not arrived yet. */
export const GET = api<Context>(async (request: NextRequest, context) => {
  const session = await optionalUser(request);
  const { reference } = await context.params;
  const paymentId = request.nextUrl.searchParams.get("paymentId");
  if (!paymentId) throw badRequest('"paymentId" is required.', { field: "paymentId" });
  return json({
    payment: await getMpesaPaymentStatus({
      reference,
      userId: session?.user.id ?? null,
      accessToken: request.headers.get("X-Access-Token"),
      paymentId,
    }),
  });
});
