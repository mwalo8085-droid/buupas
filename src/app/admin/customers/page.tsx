import AdminCustomers from "@/components/AdminCustomers";
import { listAllUsers } from "@/server/auth";

export default function AdminCustomersPage() {
  return <AdminCustomers customers={listAllUsers()} />;
}
