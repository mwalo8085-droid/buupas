import AdminBookingDetails from "@/components/AdminBookingDetails";
import { getAdminBooking } from "@/server/services/bookings";
import { notFound } from "@/server/http";

export default async function AdminBookingDetailsPage({
  params,
}: Readonly<{ params: Promise<{ reference: string }> }>) {
  const { reference } = await params;
  const booking = await getAdminBooking(reference);
  if (!booking) throw notFound("Booking not found.");
  return <AdminBookingDetails initialBooking={booking} />;
}
