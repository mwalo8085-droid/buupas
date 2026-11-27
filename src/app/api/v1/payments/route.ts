import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { api, created, readJson } from "@/server/http";
import { initiatePayment } from "@/server/services/payments";

export const POST = api(async (request: NextRequest) => {
  const session = requireUser(request);
  const body = await readJson(request);
  return created(initiatePayment(session.user.id, body));
});
