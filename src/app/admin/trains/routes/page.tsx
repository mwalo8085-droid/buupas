import AdminTrainRoutes from "@/components/AdminTrainRoutes";
import { listTrainRoutes } from "@/server/services/bus";

export default function AdminTrainRoutesPage() {
  const routes = listTrainRoutes();
  return <AdminTrainRoutes initialRoutes={routes} />;
}
