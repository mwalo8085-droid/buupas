import { NextResponse } from "next/server";
import { loginAdmin } from "@/server/auth";
import { api, readJson } from "@/server/http";
import { requiredString } from "@/server/validate";

export const POST = api(async (request) => {
  const body = await readJson(request);
  const session = await loginAdmin(
    requiredString(body, "email", { max: 254 }),
    requiredString(body, "password", { min: 1, max: 200 }),
  );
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

