
import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import {
  searchRoutes,
  createRoute,
  type CreateRouteInput,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

// Search available routes.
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

// Create a route (admin only).
export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);

  const body = await readJson(request);
  const route = await createRoute(body as CreateRouteInput);

  return created({ route });
});
