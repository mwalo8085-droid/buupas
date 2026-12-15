import { NextResponse, type NextRequest } from "next/server";
import { verifyOtp } from "@/server/auth";
import { api, readJson } from "@/server/http";
import { requiredString } from "@/server/validate";

export const POST = api(async (request: NextRequest) => {
  const body = await readJson(request);
  const challengeId = requiredString(body, "challengeId", { max: 100 });
  const code = requiredString(body, "code", {
    pattern: /^\d{6}$/,
    patternMessage: '"code" must be the 6-digit code sent to you.',
  });

  const session = await verifyOtp(challengeId, code);
  const response = NextResponse.json({ tokenType: "Bearer", ...session });
  response.cookies.set("buupass_session", session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(session.expiresAt),
  });
  return response;
});

