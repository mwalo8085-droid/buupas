import AdminScheduleDetails from "@/components/AdminScheduleDetails";
import { getScheduleDetail } from "@/server/services/bus";
import { notFound } from "@/server/http";

export default async function AdminScheduleDetailsPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const schedule = await getScheduleDetail(id);
  if (!schedule) throw notFound("Schedule not found.");
  return <AdminScheduleDetails initialSchedule={schedule} />;
}
