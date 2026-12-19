import AdminOperatorProfile from "@/components/AdminOperatorProfile";
import { getOperator } from "@/server/services/bus";
import { notFound } from "@/server/http";

export default async function AdminOperatorProfilePage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const operator = await getOperator(id);
  if (!operator) throw notFound("Operator not found.");
  return <AdminOperatorProfile initialOperator={operator} />;
}
