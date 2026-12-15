import AdminBookings from "@/components/AdminBookings";
import { listAdminBookings } from "@/server/services/bookings";

export default function AdminBookingsPage() {
  const result = listAdminBookings();
  return <AdminBookings initialBookings={result.bookings} total={result.total} page={result.page} pageSize={result.pageSize} />;
}
