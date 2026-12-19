import AdminBookings from "@/components/AdminBookings";
import { listAdminBookings } from "@/server/services/bookings";

export default async function AdminBookingsPage() {
  const result = await listAdminBookings();
  return <AdminBookings initialBookings={result.bookings} total={result.total} page={result.page} pageSize={result.pageSize} />;
}
