import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, json, notFound, readJson } from "@/server/http";
import { simulatePayment } from "@/server/services/payments";

type Context = { params: Promise<{ id: string }> };

/** Sandbox helper for local development; disabled in production. */
export const POST = api<Context>(async (request: NextRequest, context) => {
  if (process.env.NODE_ENV === "production") {
    throw notFound();
  }

  const session = requireUser(request);
  const { id } = await context.params;
  const body = await readJson(request);
  return json({ payment: simulatePayment(session.user.id, id, body) });
});
