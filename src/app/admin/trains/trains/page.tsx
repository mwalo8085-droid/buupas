import AdminTrains from "@/components/AdminTrains";
import { listTrains } from "@/server/services/bus";

export default async function AdminTrainsPage() {
  const trains = await listTrains();
  return <AdminTrains initialTrains={trains} />;
}
