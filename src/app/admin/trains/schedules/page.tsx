import AdminTrainSchedules from "@/components/AdminTrainSchedules";
import { listTrainSchedules } from "@/server/services/bus";

export default function AdminTrainSchedulesPage() {
  const schedules = listTrainSchedules();
  return <AdminTrainSchedules initialSchedules={schedules} />;
}
