import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listTrainRoutes, createTrainRoute, type TrainRoute } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ routes: await listTrainRoutes() });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const route = await createTrainRoute(
    body as {
      originStationId: string;
      destinationStationId: string;
      distanceKm?: number;
      durationMin?: number;
      basePriceCents?: number;
      currency?: string;
      status?: string;
    },
  );
  return created({ route });
});
