import AdminTrainRoutes from "@/components/AdminTrainRoutes";
import { listTrainRoutes } from "@/server/services/bus";

export default async function AdminTrainRoutesPage() {
  const routes = await listTrainRoutes();
  return <AdminTrainRoutes initialRoutes={routes} />;
}
