import AdminBuses from "@/components/AdminBuses";
import { all } from "@/server/db";
import { listBuses } from "@/server/services/bus";
import { listOperators } from "@/server/services/bus";

export default async function AdminBusesPage() {
  const buses = await listBuses();
  const operators = (await listOperators()).map((operator) => ({
    id: String(operator.id),
    slug: String(operator.slug),
    name: String(operator.name),
    rating: Number(operator.rating),
  }));
  const countRow = await all<{ count: string }>("SELECT COUNT(*) AS count FROM schedules");
  const totalSchedules = Number(countRow[0]?.count ?? 0);

  return (
    <AdminBuses initialBuses={buses} operators={operators} totalSchedules={totalSchedules} />
  );
}
