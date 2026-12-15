import AdminTrainStations from "@/components/AdminTrainStations";
import { listTrainStations } from "@/server/services/bus";

export default function AdminTrainStationsPage() {
  const stations = listTrainStations();
  return <AdminTrainStations initialStations={stations} />;
}
