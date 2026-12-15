import AdminOperators from "@/components/AdminOperators";
import { listOperators } from "@/server/services/bus";

export default function AdminOperatorsPage() {
  const operators = listOperators();
  return <AdminOperators initialOperators={operators} />;
}
