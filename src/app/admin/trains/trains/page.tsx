import AdminTrains from "@/components/AdminTrains";
import { listTrains } from "@/server/services/bus";

export default function AdminTrainsPage() {
  const trains = listTrains();
  return <AdminTrains initialTrains={trains} />;
}
