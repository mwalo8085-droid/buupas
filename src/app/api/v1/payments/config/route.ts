import { api, json } from "@/server/http";
import { getPaymentConfig } from "@/server/services/payment-gateway";

export const dynamic = "force-dynamic";

/** Public: which way customers pay (WhatsApp or M-Pesa prompt) and the WhatsApp number. No secrets. */
export const GET = api(async () => json(await getPaymentConfig()));
