
import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { searchRoutes } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const origin = params.get("origin");
  const destination = params.get("destination");

  return json({
    routes: await searchRoutes({
      origin: origin ?? undefined,
      destination: destination ?? undefined,
    }),
  });
  
});
