import AdminCustomers from "@/components/AdminCustomers";
import { listAllUsers } from "@/server/auth";

export default async function AdminCustomersPage() {
  return <AdminCustomers customers={await listAllUsers()} />;
}
