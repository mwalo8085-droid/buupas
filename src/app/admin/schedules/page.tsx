import AdminSchedules from "@/components/AdminSchedules";
import { listSchedules } from "@/server/services/bus";

export default async function AdminSchedulesPage() {
  const schedules = await listSchedules();
  return <AdminSchedules initialSchedules={schedules} />;
}
