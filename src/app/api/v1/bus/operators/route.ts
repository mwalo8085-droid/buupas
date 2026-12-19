import type { NextRequest } from "next/server";
import { api, json } from "@/server/http";
import { listOperators } from "@/server/services/bus";

export const GET = api(async (request: NextRequest) => {
  const query = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const operators = (await listOperators()).filter((operator) =>
    query ? operator.name.toLowerCase().includes(query) : true,
  );
  return json({ operators });
});

