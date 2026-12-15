import { NextResponse, type NextRequest } from "next/server";
import { logout, requireUser } from "@/server/auth";
import { api } from "@/server/http";

export const POST = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  await logout(session.tokenHash);
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete("buupass_session");
  return response;
});

