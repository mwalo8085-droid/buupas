import AdminBookings from "@/components/AdminBookings";
import { listAllBookings } from "@/server/services/bookings";

export default function AdminBookingsPage() {
  return <AdminBookings bookings={listAllBookings()} />;
}
