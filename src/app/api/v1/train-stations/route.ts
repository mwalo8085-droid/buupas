import { api, json } from "@/server/http";
import { listActiveTrainStations } from "@/server/services/train-trips";

export const dynamic = "force-dynamic";

/** Public list of active stations for the train search form. */
export const GET = api(async () => json({ stations: await listActiveTrainStations() }));
