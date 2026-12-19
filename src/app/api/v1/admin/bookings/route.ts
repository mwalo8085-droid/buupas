import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/server/http";
import { requireAdmin } from "@/server/auth";
import { listAdminBookings, type AdminBookingFilters } from "@/server/services/bookings";

export const dynamic = "force-dynamic";

export const GET = api(async (request: NextRequest) => {
  await requireAdmin(request);
  const params = request.nextUrl.searchParams;
  const filters: AdminBookingFilters = {};

  const query = params.get("query")?.trim();
  if (query) filters.query = query;

  const status = params.get("status")?.trim();
  if (status) filters.status = status;

  const paymentStatus = params.get("paymentStatus")?.trim();
  if (paymentStatus) filters.paymentStatus = paymentStatus;

  const routeId = params.get("routeId")?.trim();
  if (routeId) filters.routeId = routeId;

  const operatorId = params.get("operatorId")?.trim();
  if (operatorId) filters.operatorId = operatorId;

  const travelDate = params.get("travelDate")?.trim();
  if (travelDate) filters.travelDate = travelDate;

  const sortBy = params.get("sortBy")?.trim();
  if (sortBy) filters.sortBy = sortBy as AdminBookingFilters["sortBy"];

  const sortDir = params.get("sortDir")?.trim();
  if (sortDir) filters.sortDir = sortDir as AdminBookingFilters["sortDir"];

  const page = params.get("page")?.trim();
  if (page) filters.page = Number(page);

  const pageSize = params.get("pageSize")?.trim();
  if (pageSize) filters.pageSize = Number(pageSize);

  const result = await listAdminBookings(filters);
  return json(result);
});

export const POST = api(async (_request: NextRequest) => {
  await requireAdmin(_request);
  return json(
    { error: { code: "method_not_allowed", message: "POST not supported on this endpoint." } },
    405,
  );
});
