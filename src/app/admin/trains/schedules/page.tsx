import AdminTrainSchedules from "@/components/AdminTrainSchedules";
import { listTrainSchedules } from "@/server/services/bus";

export default async function AdminTrainSchedulesPage() {
  const schedules = await listTrainSchedules();
  return <AdminTrainSchedules initialSchedules={schedules} />;
}
