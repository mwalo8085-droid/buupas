import AdminSchedules from "@/components/AdminSchedules";
import { listSchedules } from "@/server/services/bus";

export default function AdminSchedulesPage() {
  const schedules = listSchedules();
  return <AdminSchedules initialSchedules={schedules} />;
}
