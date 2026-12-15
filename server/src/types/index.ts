export interface BookingDetail {
  id: string;
  reference: string;
  productType: "bus" | "hotel";
  status: "pending" | "confirmed" | "cancelled" | "expired";
  currency: string;
  totalCents: number;
  contact: {
    name: string;
    phone: string;
    email: string | null;
  };
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  payments: Payment[];
}

export interface Payment {
  id: string;
  bookingReference: string;
  provider: string;
  status: string;
  amountCents: number;
  currency: string;
  phone: string | null;
  providerRef: string | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface User {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
}

export interface SessionContext {
  user: User;
  tokenHash: string;
}
