import AdminOperators from "@/components/AdminOperators";
import { listOperators } from "@/server/services/bus";

export default async function AdminOperatorsPage() {
  const operators = await listOperators();
  return <AdminOperators initialOperators={operators} />;
}
