import type { NextRequest } from "next/server";
import { requestOtp } from "@/server/auth";
import { api, json, readJson } from "@/server/http";
import { requiredString } from "@/server/validate";

export const POST = api(async (request: NextRequest) => {
  const body = await readJson(request);
  const identifier = requiredString(body, "identifier", { max: 254 });
  return json(requestOtp(identifier), 201);
});

