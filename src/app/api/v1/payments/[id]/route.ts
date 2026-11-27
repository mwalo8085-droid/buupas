import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, json } from "@/server/http";
import { getPayment } from "@/server/services/payments";

type Context = { params: Promise<{ id: string }> };

export const GET = api<Context>(async (request: NextRequest, context) => {
  const session = requireUser(request);
  const { id } = await context.params;
  return json({ payment: getPayment(session.user.id, id) });
});
