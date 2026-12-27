import type {
  AdminSeatMap,
  FinoqTestResult,
  MpesaPaymentStatus,
  PaymentSettingsView,
  PublicPaymentConfig,
  TestPromptResult,
  TestPromptStatus,
  AdminBusRoute,
  AdminBooking,
  AdminBookingListResponse,
  AuthCredentials,
  AuthSession,
  BookingDetail,
  Bus,
  AdminRoute,
  BusRoute,
  City,
  Flight,
  FlightSearchQuery,
  FlightSearchResult,
  HotelDetail,
  HotelSearchResult,
  HotelSummary,
  Operator,
  Payment,
  PaymentProvider,
  PublicUser,
  Schedule,
  Train,
  TrainRoute,
  TrainSchedule,
  TrainStation,
  TrainStationOption,
  TrainStatus,
  TrainTripDetail,
  TrainTripSearchResult,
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
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /** Overrides the origin; used by server components. */
  baseUrl?: string;
  token?: string;
  /** Guest booking secret, sent as `X-Access-Token`. */
  accessToken?: string;
};

/**
 * On the browser we stay same-origin so the session cookie is sent automatically.
 * On the server we call the internal server service over HTTP; Vercel service
 * bindings inject the target's base URL into SERVER_URL. Fall back to
 * INTERNAL_API_URL for local/dev overrides.
 */
function defaultBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  const configured =
    process.env.SERVER_URL ??
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ??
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
  if (options.accessToken) headers["x-access-token"] = options.accessToken;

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
  async register(credentials: AuthCredentials): Promise<AuthSession> {
    return apiRequest<AuthSession>("/auth/register", {
      method: "POST",
      body: credentials,
    });
  },

  async login(credentials: AuthCredentials): Promise<AuthSession> {
    return apiRequest<AuthSession>("/auth/login", {
      method: "POST",
      body: credentials,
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

  /** Admin: add a city by name, or get the existing city with that name. */
  async createCity(input: { name: string; county?: string }): Promise<{ city: City; created: boolean }> {
    return apiRequest<{ city: City; created: boolean }>("/cities", { method: "POST", body: input });
  },

  async routes(params: { origin?: string; destination?: string } = {}, signal?: AbortSignal): Promise<BusRoute[]> {
    const result = await apiRequest<{ routes: BusRoute[] }>("/bus/routes", {
      query: params,
      signal,
    });
    return result.routes;
  },
   

  async listAdminRoutes(filters: {
    query?: string;
    status?: "active" | "inactive";
    sortBy?: "name" | "origin" | "destination" | "status" | "created_at";
    sortDir?: "asc" | "desc";
    signal?: AbortSignal;
  } = {}): Promise<AdminBusRoute[]> {
    const result = await apiRequest<{ routes: AdminBusRoute[] }>("/bus/routes/admin", {
      query: {
        query: filters.query,
        status: filters.status,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      },
      signal: filters.signal,
    });
    return result.routes;
  },

  async createRoute(input: {
    originCityId: string;
    destinationCityId: string;
    distanceKm?: number;
    durationMin: number;
    basePriceCents: number;
    currency?: string;
    status?: "active" | "inactive";
  }): Promise<AdminBusRoute> {
    const result = await apiRequest<{ route: AdminBusRoute }>("/bus/routes", {
      method: "POST",
      body: input,
    });
    return result.route;
  },

  async updateRoute(
    id: string,
    input: {
      originCityId?: string;
      destinationCityId?: string;
      distanceKm?: number | null;
      durationMin?: number;
      basePriceCents?: number | null;
      currency?: string | null;
      status?: "active" | "inactive";
    },
  ): Promise<AdminBusRoute> {
    const result = await apiRequest<{ route: AdminBusRoute }>(
      `/bus/routes/${encodeURIComponent(id)}`,
      { method: "PATCH", body: input },
    );
    return result.route;
  },

  async deleteRoute(id: string): Promise<void> {
    await apiRequest<void>(`/bus/routes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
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

  async listBuses(filters: {
    query?: string;
    operatorId?: string;
    status?: string;
    busType?: string;
    sortBy?: string;
    sortDir?: string;
    signal?: AbortSignal;
  }): Promise<Bus[]> {
    const result = await apiRequest<{ buses: Bus[] }>("/buses", {
      query: {
        query: filters.query,
        operatorId: filters.operatorId,
        status: filters.status,
        busType: filters.busType,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      },
      signal: filters.signal,
    });
    return result.buses;
  },

  async getBus(id: string, signal?: AbortSignal): Promise<Bus> {
    const result = await apiRequest<{ bus: Bus }>(`/buses/${encodeURIComponent(id)}`, {
      signal,
    });
    return result.bus;
  },

  async createBus(input: {
    registrationNumber: string;
    name: string;
    operatorId: string;
    model?: string;
    busType?: string;
    seatCapacity?: number;
    amenities?: string[];
    status?: string;
  }): Promise<Bus> {
    const result = await apiRequest<{ bus: Bus }>("/buses", {
      method: "POST",
      body: input,
    });
    return result.bus;
  },

  async updateBus(
    id: string,
    input: {
      name?: string;
      operatorId?: string;
      model?: string;
      busType?: string;
      seatCapacity?: number;
      amenities?: string[];
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<Bus> {
    const result = await apiRequest<{ bus: Bus }>(
      `/buses/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.bus;
  },

  async deleteBus(id: string): Promise<void> {
    await apiRequest<void>(`/buses/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  async listOperators(filters: {
    query?: string;
    status?: string;
    sortBy?: string;
    sortDir?: string;
    signal?: AbortSignal;
  }): Promise<Operator[]> {
    const result = await apiRequest<{ operators: Operator[] }>("/operators", {
      query: {
        query: filters.query,
        status: filters.status,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      },
      signal: filters.signal,
    });
    return result.operators;
  },

  async getOperator(id: string, signal?: AbortSignal): Promise<Operator> {
    const result = await apiRequest<{ operator: Operator }>(
      `/operators/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.operator;
  },

  async createOperator(input: {
    name: string;
    slug: string;
    rating?: number;
    email?: string;
    phone?: string;
    address?: string;
    contactPerson?: string;
    registrationNumber?: string;
    logoUrl?: string | null;
    status?: string;
  }): Promise<Operator> {
    const result = await apiRequest<{ operator: Operator }>("/operators", {
      method: "POST",
      body: input,
    });
    return result.operator;
  },

  async updateOperator(
    id: string,
    input: {
      slug?: string;
      name?: string;
      rating?: number;
      email?: string | null;
      phone?: string | null;
      address?: string | null;
      contactPerson?: string | null;
      registrationNumber?: string | null;
      logoUrl?: string | null;
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<Operator> {
    const result = await apiRequest<{ operator: Operator }>(
      `/operators/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.operator;
  },

  async deleteOperator(id: string): Promise<void> {
    await apiRequest<void>(`/operators/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};

export const scheduleApi = {
  async listSchedules(filters: {
    query?: string;
    routeId?: string;
    operatorId?: string;
    busId?: string;
    status?: string;
    sortBy?: string;
    sortDir?: string;
    signal?: AbortSignal;
  }): Promise<Schedule[]> {
    const result = await apiRequest<{ schedules: Schedule[] }>("/schedules", {
      query: {
        query: filters.query,
        routeId: filters.routeId,
        operatorId: filters.operatorId,
        busId: filters.busId,
        status: filters.status,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      },
      signal: filters.signal,
    });
    return result.schedules;
  },

  async getSchedule(id: string, signal?: AbortSignal): Promise<Schedule> {
    const result = await apiRequest<{ schedule: Schedule }>(
      `/schedules/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.schedule;
  },

  async createSchedule(input: {
    routeId: string;
    operatorId: string;
    departTime: string;
    durationMin?: number;
    priceCents?: number;
    currency?: string;
    busClass?: string;
    totalSeats?: number;
    amenities?: string[];
    busId?: string;
    status?: string;
  }): Promise<Schedule> {
    const result = await apiRequest<{ schedule: Schedule }>("/schedules", {
      method: "POST",
      body: input,
    });
    return result.schedule;
  },

  async updateSchedule(
    id: string,
    input: {
      routeId?: string;
      operatorId?: string;
      departTime?: string;
      durationMin?: number | null;
      priceCents?: number | null;
      currency?: string | null;
      busClass?: string | null;
      totalSeats?: number | null;
      amenities?: string[] | null;
      busId?: string | null;
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<Schedule> {
    const result = await apiRequest<{ schedule: Schedule }>(
      `/schedules/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.schedule;
  },

  async deleteSchedule(id: string): Promise<void> {
    await apiRequest<void>(`/schedules/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};

export const routeApi = {
  /** Admin: list bus routes. */
  async list(filters: { status?: string; query?: string } = {}): Promise<AdminRoute[]> {
    const result = await apiRequest<{ routes: AdminRoute[] }>("/routes", { query: filters });
    return result.routes;
  },

  /** Admin: create a new city-to-city route. */
  async create(input: {
    originCityId: string;
    destinationCityId: string;
    durationMin: number;
    basePriceCents: number;
    distanceKm?: number;
  }): Promise<AdminRoute> {
    const result = await apiRequest<{ route: AdminRoute }>("/routes", { method: "POST", body: input });
    return result.route;
  },
};

export const trainApi = {
  async listStations(signal?: AbortSignal): Promise<TrainStation[]> {
    const result = await apiRequest<{ stations: TrainStation[] }>("/trains/stations", {
      signal,
    });
    return result.stations;
  },

  async getStation(id: string, signal?: AbortSignal): Promise<TrainStation> {
    const result = await apiRequest<{ station: TrainStation }>(
      `/trains/stations/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.station;
  },

  async createStation(input: {
    code: string;
    name: string;
    fullName: string;
    status?: string;
  }, signal?: AbortSignal): Promise<TrainStation> {
    const result = await apiRequest<{ station: TrainStation }>("/trains/stations", {
      method: "POST",
      body: input,
      signal,
    });
    return result.station;
  },

  async updateStation(
    id: string,
    input: { name?: string; fullName?: string; status?: string },
    signal?: AbortSignal,
  ): Promise<TrainStation> {
    const result = await apiRequest<{ station: TrainStation }>(
      `/trains/stations/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.station;
  },

  async deleteStation(id: string, signal?: AbortSignal): Promise<void> {
    await apiRequest<void>(`/trains/stations/${encodeURIComponent(id)}`, {
      method: "DELETE",
      signal,
    });
  },

  async listRoutes(signal?: AbortSignal): Promise<TrainRoute[]> {
    const result = await apiRequest<{ routes: TrainRoute[] }>("/trains/routes", {
      signal,
    });
    return result.routes;
  },

  async getRoute(id: string, signal?: AbortSignal): Promise<TrainRoute> {
    const result = await apiRequest<{ route: TrainRoute }>(
      `/trains/routes/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.route;
  },

  async createRoute(input: {
    originStationId: string;
    destinationStationId: string;
    distanceKm?: number;
    durationMin?: number;
    basePriceCents?: number;
    currency?: string;
    status?: string;
  }, signal?: AbortSignal): Promise<TrainRoute> {
    const result = await apiRequest<{ route: TrainRoute }>("/trains/routes", {
      method: "POST",
      body: input,
      signal,
    });
    return result.route;
  },

  async updateRoute(
    id: string,
    input: {
      originStationId?: string;
      destinationStationId?: string;
      distanceKm?: number | null;
      durationMin?: number;
      basePriceCents?: number | null;
      currency?: string | null;
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<TrainRoute> {
    const result = await apiRequest<{ route: TrainRoute }>(
      `/trains/routes/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.route;
  },

  async deleteRoute(id: string, signal?: AbortSignal): Promise<void> {
    await apiRequest<void>(`/trains/routes/${encodeURIComponent(id)}`, {
      method: "DELETE",
      signal,
    });
  },

  async listTrains(signal?: AbortSignal): Promise<Train[]> {
    const result = await apiRequest<{ trains: Train[] }>("/trains/trains", {
      signal,
    });
    return result.trains;
  },

  async getTrain(id: string, signal?: AbortSignal): Promise<Train> {
    const result = await apiRequest<{ train: Train }>(
      `/trains/trains/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.train;
  },

  async createTrain(input: {
    trainNumber: string;
    name: string;
    operatorId: string;
    trainType?: string;
    seatCapacity?: number;
    amenities?: string[];
    status?: string;
  }, signal?: AbortSignal): Promise<Train> {
    const result = await apiRequest<{ train: Train }>("/trains/trains", {
      method: "POST",
      body: input,
      signal,
    });
    return result.train;
  },

  async updateTrain(
    id: string,
    input: {
      name?: string;
      operatorId?: string;
      trainType?: string | null;
      seatCapacity?: number | null;
      amenities?: string[] | null;
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<Train> {
    const result = await apiRequest<{ train: Train }>(
      `/trains/trains/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.train;
  },

  async deleteTrain(id: string, signal?: AbortSignal): Promise<void> {
    await apiRequest<void>(`/trains/trains/${encodeURIComponent(id)}`, {
      method: "DELETE",
      signal,
    });
  },

  async listSchedules(filters: {
    query?: string;
    routeId?: string;
    operatorId?: string;
    trainId?: string;
    status?: string;
    sortBy?: string;
    sortDir?: string;
    signal?: AbortSignal;
  }): Promise<TrainSchedule[]> {
    const result = await apiRequest<{ schedules: TrainSchedule[] }>("/trains/schedules", {
      query: {
        query: filters.query,
        routeId: filters.routeId,
        operatorId: filters.operatorId,
        trainId: filters.trainId,
        status: filters.status,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      },
      signal: filters.signal,
    });
    return result.schedules;
  },

  async getSchedule(id: string, signal?: AbortSignal): Promise<TrainSchedule> {
    const result = await apiRequest<{ schedule: TrainSchedule }>(
      `/trains/schedules/${encodeURIComponent(id)}`,
      { signal },
    );
    return result.schedule;
  },

  async createSchedule(input: {
    routeId: string;
    operatorId: string;
    departTime: string;
    arrivalTime: string;
    durationMin?: number;
    priceCents?: number;
    currency?: string;
    trainClass?: string;
    totalSeats?: number;
    amenities?: string[];
    trainId?: string;
    status?: string;
  }, signal?: AbortSignal): Promise<TrainSchedule> {
    const result = await apiRequest<{ schedule: TrainSchedule }>("/trains/schedules", {
      method: "POST",
      body: input,
      signal,
    });
    return result.schedule;
  },

  async updateSchedule(
    id: string,
    input: {
      routeId?: string;
      operatorId?: string;
      trainId?: string | null;
      departTime?: string;
      arrivalTime?: string;
      durationMin?: number | null;
      priceCents?: number | null;
      currency?: string | null;
      trainClass?: string | null;
      totalSeats?: number | null;
      amenities?: string[] | null;
      status?: string;
    },
    signal?: AbortSignal,
  ): Promise<TrainSchedule> {
    const result = await apiRequest<{ schedule: TrainSchedule }>(
      `/trains/schedules/${encodeURIComponent(id)}`,
      { method: "PUT", body: input, signal },
    );
    return result.schedule;
  },

  async deleteSchedule(id: string, signal?: AbortSignal): Promise<void> {
    await apiRequest<void>(`/trains/schedules/${encodeURIComponent(id)}`, {
      method: "DELETE",
      signal,
    });
  },
};

export const flightApi = {
  async search(
    input: FlightSearchQuery,
    signal?: AbortSignal,
  ): Promise<FlightSearchResult> {
    return apiRequest<FlightSearchResult>("/flights", {
      query: {
        from: input.from,
        to: input.to,
        departDate: input.departDate,
        returnDate: input.returnDate,
        travellers: input.travellers,
        cabinClass: input.cabinClass,
      },
      signal,
    });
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

  async createHotel(input: {
    name: string;
    slug?: string;
    cityId: string;
    address: string;
    description: string;
    starRating: number;
    guestRating?: number;
    image: string;
    amenities?: string[];
  }): Promise<HotelSummary> {
    const result = await apiRequest<{ hotel: HotelSummary }>("/hotels", {
      method: "POST",
      body: input,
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

export type TrainBookingInput = BusBookingInput;

export const trainTripApi = {
  async stations(signal?: AbortSignal): Promise<TrainStationOption[]> {
    const result = await apiRequest<{ stations: TrainStationOption[] }>("/train-stations", { signal });
    return result.stations;
  },

  async search(
    params: { from: string; to: string; date: string; passengers?: number },
    signal?: AbortSignal,
  ): Promise<TrainTripSearchResult> {
    return apiRequest<TrainTripSearchResult>("/train-trips", { query: params, signal });
  },

  async getTrip(scheduleId: string, date: string, signal?: AbortSignal): Promise<TrainTripDetail> {
    const result = await apiRequest<{ trip: TrainTripDetail }>(
      `/train-trips/${encodeURIComponent(scheduleId)}`,
      { query: { date }, signal },
    );
    return result.trip;
  },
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

  async createTrain(input: TrainBookingInput): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>("/bookings/train", {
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

  /** `accessToken` is the guest secret returned when the booking was created. */
  async get(reference: string, signal?: AbortSignal, accessToken?: string): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>(
      `/bookings/${encodeURIComponent(reference)}`,
      { signal, accessToken },
    );
    return result.booking;
  },

  async cancel(reference: string, accessToken?: string): Promise<BookingDetail> {
    const result = await apiRequest<{ booking: BookingDetail }>(
      `/bookings/${encodeURIComponent(reference)}/cancel`,
      { method: "POST", accessToken },
    );
    return result.booking;
  },
};

export const adminBookingApi = {
  async list(filters: {
    query?: string;
    status?: string;
    paymentStatus?: string;
    routeId?: string;
    operatorId?: string;
    travelDate?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    pageSize?: number;
    signal?: AbortSignal;
  }): Promise<AdminBookingListResponse> {
    const result = await apiRequest<AdminBookingListResponse>("/admin/bookings", {
      query: {
        query: filters.query,
        status: filters.status,
        paymentStatus: filters.paymentStatus,
        routeId: filters.routeId,
        operatorId: filters.operatorId,
        travelDate: filters.travelDate,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
        page: filters.page,
        pageSize: filters.pageSize,
      },
      signal: filters.signal,
    });
    return result;
  },

  async get(reference: string, signal?: AbortSignal): Promise<AdminBooking> {
    const result = await apiRequest<{ booking: AdminBooking }>(
      `/admin/bookings/${encodeURIComponent(reference)}`,
      { signal },
    );
    return result.booking;
  },

  async cancel(reference: string, signal?: AbortSignal): Promise<AdminBooking> {
    const result = await apiRequest<{ booking: AdminBooking }>(
      `/admin/bookings/${encodeURIComponent(reference)}/cancel`,
      { method: "POST", signal },
    );
    return result.booking;
  },

  async confirm(reference: string, signal?: AbortSignal): Promise<AdminBooking> {
    const result = await apiRequest<{ booking: AdminBooking }>(
      `/admin/bookings/${encodeURIComponent(reference)}/confirm`,
      { method: "POST", signal },
    );
    return result.booking;
  },
};

export const paymentConfigApi = {
  async get(signal?: AbortSignal): Promise<PublicPaymentConfig> {
    return apiRequest<PublicPaymentConfig>("/payments/config", { signal });
  },
};

export type PaymentSettingsInput = {
  method?: "whatsapp" | "finoq";
  whatsappNumber?: string;
  username?: string;
  password?: string;
  secret?: string;
  accountId?: string;
  channelId?: string;
  clearFinoq?: boolean;
  useCallback?: boolean;
};

export const adminPaymentApi = {
  async get(signal?: AbortSignal): Promise<PaymentSettingsView> {
    const result = await apiRequest<{ settings: PaymentSettingsView }>("/admin/payments/settings", { signal });
    return result.settings;
  },

  async save(input: PaymentSettingsInput): Promise<PaymentSettingsView> {
    const result = await apiRequest<{ settings: PaymentSettingsView }>("/admin/payments/settings", {
      method: "PUT",
      body: input,
    });
    return result.settings;
  },

  /** Sends a real prompt for a small amount (no booking) and returns FinoQ's raw answer. */
  async sendTestPrompt(input: PaymentSettingsInput & { phone: string; amount: number; includeCallback: boolean }): Promise<TestPromptResult> {
    const result = await apiRequest<{ result: TestPromptResult }>("/admin/payments/settings/test-prompt", {
      method: "POST",
      body: input,
    });
    return result.result;
  },

  async checkTestPrompt(input: PaymentSettingsInput & { reference: string }): Promise<TestPromptStatus> {
    const result = await apiRequest<{ status: TestPromptStatus }>("/admin/payments/settings/test-prompt/status", {
      method: "POST",
      body: input,
    });
    return result.status;
  },

  /** Checks typed-in credentials (blank fields use the saved ones). Saves nothing. */
  async test(input: PaymentSettingsInput): Promise<FinoqTestResult> {
    const result = await apiRequest<{ result: FinoqTestResult }>("/admin/payments/settings/test", {
      method: "POST",
      body: input,
    });
    return result.result;
  },
};

export const mpesaApi = {
  async start(reference: string, phone: string, accessToken?: string): Promise<{ paymentId: string }> {
    const result = await apiRequest<{ payment: { paymentId: string } }>(
      `/bookings/${encodeURIComponent(reference)}/mpesa`,
      { method: "POST", body: { phone }, accessToken },
    );
    return result.payment;
  },

  async status(reference: string, paymentId: string, accessToken?: string, signal?: AbortSignal): Promise<MpesaPaymentStatus> {
    const result = await apiRequest<{ payment: MpesaPaymentStatus }>(
      `/bookings/${encodeURIComponent(reference)}/mpesa`,
      { query: { paymentId }, accessToken, signal },
    );
    return result.payment;
  },
};

export const adminSeatApi = {
  async get(scheduleId: string, signal?: AbortSignal): Promise<AdminSeatMap> {
    const result = await apiRequest<{ seatMap: AdminSeatMap }>(
      `/admin/schedules/${encodeURIComponent(scheduleId)}/seats`,
      { signal },
    );
    return result.seatMap;
  },

  /** Number of blocked seats per schedule id (only schedules that have any). */
  async counts(signal?: AbortSignal): Promise<Record<string, number>> {
    const result = await apiRequest<{ counts: Record<string, number> }>("/admin/schedules/seat-blocks", { signal });
    return result.counts;
  },

  /** Blocks exactly these seats on every day (an empty list releases them all). */
  async setBlocked(scheduleId: string, seats: number[]): Promise<AdminSeatMap> {
    const result = await apiRequest<{ seatMap: AdminSeatMap }>(
      `/admin/schedules/${encodeURIComponent(scheduleId)}/seats`,
      { method: "PUT", body: { seats } },
    );
    return result.seatMap;
  },

  /** Blocks `percent` of the seats, spread out evenly; replaces earlier blocks. */
  async fillPercent(scheduleId: string, percent: number): Promise<AdminSeatMap> {
    const result = await apiRequest<{ seatMap: AdminSeatMap }>(
      `/admin/schedules/${encodeURIComponent(scheduleId)}/seats`,
      { method: "POST", body: { action: "percent", percent } },
    );
    return result.seatMap;
  },

  async clear(scheduleId: string): Promise<AdminSeatMap> {
    const result = await apiRequest<{ seatMap: AdminSeatMap }>(
      `/admin/schedules/${encodeURIComponent(scheduleId)}/seats`,
      { method: "POST", body: { action: "clear" } },
    );
    return result.seatMap;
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



