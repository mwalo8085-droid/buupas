import { NextResponse, type NextRequest } from "next/server";
import { registerCustomer } from "@/server/auth";
import { api, readJson } from "@/server/http";
import { requiredEmail, requiredString } from "@/server/validate";

export const POST = api(async (request: NextRequest) => {
  const body = await readJson(request);
  const email = requiredEmail(body, "email");
  const password = requiredString(body, "password", { min: 8, max: 128 });

  const session = await registerCustomer(email, password);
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
