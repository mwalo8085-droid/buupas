import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listTrainStations, createTrainStation, type TrainStation } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ stations: await listTrainStations() });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const station = await createTrainStation(
    body as { code: string; name: string; fullName: string; status?: string },
  );
  return created({ station });
});
