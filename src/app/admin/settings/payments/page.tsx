import AdminPaymentSettings from "@/components/AdminPaymentSettings";
import { getPaymentSettingsView } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

export default async function AdminPaymentSettingsPage() {
  return <AdminPaymentSettings initial={await getPaymentSettingsView()} />;
}
