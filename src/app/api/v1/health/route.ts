import { one } from "@/server/db";
import { api, json } from "@/server/http";

export const GET = api(async () => {
  const db = await one<{ ok: number }>("SELECT 1 AS ok");
  return json({
    status: db?.ok === 1 ? "ok" : "degraded",
    service: "buupass-api",
    version: "v1",
    database: "postgres",
    time: new Date().toISOString(),
  });
});
