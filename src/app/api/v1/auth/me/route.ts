import type { NextRequest } from "next/server";
import { requireUser, serializeUser, updateProfile } from "@/server/auth";
import { api, json, readJson } from "@/server/http";
import { optionalEmail, requiredString } from "@/server/validate";

export const GET = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  return json({ user: serializeUser(session.user) });
});

export const PATCH = api(async (request: NextRequest) => {
  const session = await requireUser(request);
  const body = await readJson(request);

  const changes: { name?: string | null; email?: string | null } = {};
  if ("name" in body) {
    changes.name = requiredString(body, "name", { min: 2, max: 100 });
  }
  if ("email" in body) {
    changes.email = optionalEmail(body, "email");
  }

  return json({ user: await updateProfile(session.user.id, changes) });
});

