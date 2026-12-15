import AdminBuses from "@/components/AdminBuses";
import { all } from "@/server/db";
import { listBuses } from "@/server/services/bus";
import { listOperators } from "@/server/services/bus";

export default function AdminBusesPage() {
  const buses = listBuses();
  const operators = listOperators().map((operator) => ({
    id: String(operator.id),
    slug: String(operator.slug),
    name: String(operator.name),
    rating: Number(operator.rating),
  }));
  const totalSchedules =
    Number((all<{ count: string }>("SELECT COUNT(*) AS count FROM schedules")[0]?.count) ?? 0);

  return (
    <AdminBuses initialBuses={buses} operators={operators} totalSchedules={totalSchedules} />
  );
}
