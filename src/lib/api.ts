import type {
  AuthSession,
  BookingDetail,
  BusRoute,
  City,
  HotelDetail,
  HotelSearchResult,
  Operator,
  OtpChallenge,
  Payment,
  PaymentProvider,
  PublicUser,
  TripDetail,
  TripSearchResult,
} from "@/types/api";

/** Error returned by the BuuPass API (`{ error: { code, message, details } }`). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

type QueryValue = string | number | boolean | null | undefined;

export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /** Overrides the origin; used by server components. */
  baseUrl?: string;
  token?: string;
};

/**
 * On the browser we stay same-origin so the session cookie is sent automatically.
 * On the server we call the app over HTTP; deploy-time override with INTERNAL_API_URL.
 */
function defaultBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  const configured =
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    `http://localhost:${process.env.PORT ?? 3000}`;
  return configured.replace(/\/$/, "");
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const search = query.toString();
  const suffix = search ? `?${search}` : "";

  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${options.baseUrl ?? defaultBaseUrl()}/api/v1${path}${suffix}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "network_error", "Could not reach the BuuPass service. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; details?: unknown } }
    | T
    | null;

  if (!response.ok) {
    const envelope = payload as { error?: { code?: string; message?: string; details?: unknown } } | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? "request_failed",
      envelope?.error?.message ?? "The request could not be completed.",
      envelope?.error?.details,
    );
  }

  return payload as T;
}

export type StayQuery = {
  checkIn?: string;
  checkOut?: string;
  rooms?: number;
  adults?: number;
  children?: number;
};

export const authApi = {
  async requestOtp(identifier: string): Promise<OtpChallenge> {
    return apiRequest<OtpChallenge>("/auth/otp/request", {
      method: "POST",
      body: { identifier },
    });
  },

  async verifyOtp(challengeId: string, code: string): Promise<AuthSession> {
    return apiRequest<AuthSession>("/auth/otp/verify", {
      method: "POST",
      body: { challengeId, code },
    });
  },

  async me(): Promise<PublicUser> {
    const result = await apiRequest<{ user: PublicUser }>("/auth/me");
    return result.user;
  },

  async logout(): Promise<void> {
    await apiRequest<void>("/auth/logout", { method: "POST" });
  },
};

export const busApi = {
  async cities(query = "", limit = 20, signal?: AbortSignal): Promise<City[]> {
    const result = await apiRequest<{ cities: City[] }>("/bus/cities", {
      query: { q: query, limit },
      signal,
    });
    return result.cities;
  },

  async routes(params: { origin?: string; destination?: string } = {}, signal?: AbortSignal): Promise<BusRoute[]> {
    const result = await apiRequest<{ routes: BusRoute[] }>("/bus/routes", {
      query: params,
      signal,
    });
    return result.routes;
  },

  async operators(query = "", signal?: AbortSignal): Promise<Operator[]> {
    const result = await apiRequest<{ operators: Operator[] }>("/bus/operators", {
      query: { q: query },
      signal,
    });
    return result.operators;
  },

  async searchTrips(
    input: { from: string; to: string; date: string; passengers?: number },
    signal?: AbortSignal,
  ): Promise<TripSearchResult> {
    return apiRequest<TripSearchResult>("/bus/trips", {
      query: {
        from: input.from,
        to: input.to,
        date: input.date,
        passengers: input.passengers ?? 1,
      },
      signal,
    });
  },

  async getTrip(scheduleId: string, date: string, signal?: AbortSignal): Promise<TripDetail> {
    const result = await apiRequest<{ trip: TripDetail }>(
      `/bus/trips/${encodeURIComponent(scheduleId)}`,
      { query: { date }, signal },
    );
    return result.trip;
  },
};

export const hotelApi = {
  async search(
    input: StayQuery & { destination?: string },
    signal?: AbortSignal,
  ): Promise<HotelSearchResult> {
    return apiRequest<HotelSearchResult>("/hotels", {
      query: {
        destination: input.destination,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        rooms: input.rooms,
        adults: input.adults,
        children: input.children,
      },
      signal,
    });
  },

  async get(slug: string, stay: StayQuery, signal?: AbortSignal): Promise<HotelDetail> {
    const result = await apiRequest<{ hotel: HotelDetail }>(`/hotels/${encodeURIComponent(slug)}`, {
      query: {
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        rooms: stay.rooms,
        adults: stay.adults,
        children: stay.children,
      },
      signal,
    });
    return result.hotel;
  },
};

export type BusBookingInput = {
  scheduleId: string;
  travelDate: string;
  seats: { seatNumber: number; passengerName: string; passengerPhone?: string }[];
  contact: { name: string; phone: string; email?: string };
  notes?: string;
};

export type HotelBookingInput = {
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  adults: number;
  children: number;
  contact: { name: string; phone: string; email?: string };
  notes?: string;
};

export const bookingApi = {
  async createBus(input: BusBookingInput): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>("/bookings/bus", {
      method: "POST",
      body: input,
    });
    return result.booking;
  },

  async createHotel(input: HotelBookingInput): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>("/bookings/hotel", {
      method: "POST",
      body: input,
    });
    return result.booking;
  },

  async list(status?: string, signal?: AbortSignal): Promise<BookingDetail[]> {
    const result = await apiRequest<{ bookings: BookingDetail[] }>("/bookings", {
      query: { status },
      signal,
    });
    return result.bookings;
  },

  async get(reference: string, signal?: AbortSignal): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>(
      `/bookings/${encodeURIComponent(reference)}`,
      { signal },
    );
    return result.booking;
  },

  async cancel(reference: string): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>(
      `/bookings/${encodeURIComponent(reference)}/cancel`,
      { method: "POST" },
    );
    return result.booking;
  },
};

export const paymentApi = {
  async create(input: {
    bookingReference: string;
    provider: PaymentProvider;
    phone?: string;
  }): Promise<{ payment: Payment; instructions: string }> {
    return apiRequest<{ payment: Payment; instructions: string }>("/payments", {
      method: "POST",
      body: input,
    });
  },

  async get(id: string, signal?: AbortSignal): Promise<Payment> {
    const result = await apiRequest<{ payment: Payment }>(`/payments/${encodeURIComponent(id)}`, { signal });
    return result.payment;
  },

  /** Development-only sandbox helper. */
  async simulate(id: string, status: "succeeded" | "failed" = "succeeded", reason?: string): Promise<Payment> {
    const result = await apiRequest<{ payment: Payment }>(
      `/payments/${encodeURIComponent(id)}/simulate`,
      { method: "POST", body: { status, reason } },
    );
    return result.payment;
  },
};
