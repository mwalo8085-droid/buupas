import type { NextRequest } from "next/server";
import { api, json, created, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listTrains, createTrain, type Train } from "@/server/services/bus";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  return json({ trains: await listTrains() });
});

export const POST = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const body = await readJson(request);
  const train = await createTrain(
    body as {
      trainNumber: string;
      name: string;
      operatorId: string;
      trainType?: string;
      seatCapacity?: number;
      amenities?: string[];
      status?: string;
    },
  );
  return created({ train });
});
