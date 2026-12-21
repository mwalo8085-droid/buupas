import AdminBusRoutes from "@/components/AdminBusRoutes";
import {
  listCities,
  listRoutes,
} from "@/server/services/bus";

export const dynamic = "force-dynamic";

export default async function AdminBusRoutesPage() {
  const [routes, cities] = await Promise.all([
    listRoutes(),
    listCities("", 500),
  ]);

  return (
    <AdminBusRoutes
      initialRoutes={routes}
      cities={cities}
    />
  );
}