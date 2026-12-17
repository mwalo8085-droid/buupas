import AdminTrainStations from "@/components/AdminTrainStations";
import { listTrainStations } from "@/server/services/bus";

export default async function AdminTrainStationsPage() {
  const stations = await listTrainStations();
  return <AdminTrainStations initialStations={stations} />;
}
