/** Shared response shapes for the BuuPass v1 API (see docs/api.md). */

export type City = {
  id: string;
  name: string;
  county: string | null;
  country: string;
};

export type BusRoute = {
  id: string;
  origin: { id: string; name: string };
  destination: { id: string; name: string };
  distanceKm: number | null;
  durationMin: number;
  fromPriceCents: number | null;
  currency: string;
};

export type AdminBusRoute = {
  id: string;
  originId: string;
  originName: string;
  originCounty: string | null;
  originCountry: string;
  destinationId: string;
  destinationName: string;
  destinationCounty: string | null;
  destinationCountry: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type Trip = {
  scheduleId: string;
  operator: { id: string; name: string; rating: number; logoUrl: string | null };
  route: {
    id: string;
    from: { id: string; name: string };
    to: { id: string; name: string };
    distanceKm: number | null;
  };
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  amenities: string[];
  totalSeats: number;
  seatsAvailable: number;
};

export type TripDetail = Trip & { bookedSeats: number[] };

export type TrainStationOption = { id: string; code: string; name: string; fullName: string };

export type TrainTrip = {
  scheduleId: string;
  operator: { id: string; name: string; rating: number; logoUrl: string | null };
  train: { number: string | null; name: string | null } | null;
  route: {
    from: { id: string; code: string; name: string };
    to: { id: string; code: string; name: string };
    distanceKm: number | null;
  };
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  trainClass: string;
  amenities: string[];
  totalSeats: number;
  seatsAvailable: number;
};

export type TrainTripDetail = TrainTrip & { bookedSeats: number[] };

/** A station pair that has at least one active, bookable train schedule. */
export type TrainRouteOption = {
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  fromPriceCents: number;
  currency: string;
};

export type TrainTripSearchResult = {
  from: TrainStationOption | null;
  to: TrainStationOption | null;
  travelDate: string;
  passengers: number;
  trips: TrainTrip[];
};

/** Seats an admin has blocked for a bus schedule; blocks apply to every day. */
export type AdminSeatMap = {
  scheduleId: string;
  totalSeats: number;
  seats: { seatNumber: number; blocked: boolean }[];
  blockedCount: number;
  blockedPercent: number;
};

export type TripSearchResult = {
  from: City | null;
  to: City | null;
  travelDate: string;
  passengers: number;
  trips: Trip[];
};

export type Operator = {
  id: string;
  slug: string;
  name: string;
  rating: number;
  email: string | null;
  phone: string | null;
  address: string | null;
  contactPerson: string | null;
  registrationNumber: string | null;
  logoUrl: string | null;
  status: OperatorStatus;
  createdAt: string;
  updatedAt: string;
  busCount: number;
  scheduleCount: number;
};

export type OperatorStatus = "active" | "inactive";

export type BusStatus = "active" | "inactive" | "maintenance";

export type Bus = {
  id: string;
  registrationNumber: string;
  name: string;
  operatorId: string;
  operatorName: string;
  operatorSlug: string;
  model: string;
  busType: string;
  seatCapacity: number;
  amenities: string[];
  status: BusStatus;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type ScheduleStatus = "active" | "inactive" | "cancelled";

export type Schedule = {
  id: string;
  routeId: string;
  routeName: string;
  originId: string;
  originName: string;
  originCounty: string | null;
  originCountry: string;
  destinationId: string;
  destinationName: string;
  destinationCounty: string | null;
  destinationCountry: string;
  operatorId: string;
  operatorName: string;
  operatorSlug: string;
  operatorRating: number;
  busId: string | null;
  busRegistrationNumber: string | null;
  busName: string | null;
  departTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  totalSeats: number;
  amenities: string[];
  status: ScheduleStatus;
  createdAt: string;
  updatedAt: string;
};

export type HotelSummary = {
  id: string;
  slug: string;
  name: string;
  address: string;
  description: string;
  starRating: number;
  guestRating: number;
  reviewCount: number;
  image: string;
  amenities: string[];
  city: City;
  fromPricePerNightCents: number | null;
  currency: string;
  availableRoomTypes: number;
  nights: number | null;
  lowestStayTotalCents: number | null;
};

export type Stay = { checkIn: string; checkOut: string; nights: number };

export type GuestCounts = { rooms: number; adults: number; children: number };

export type HotelSearchResult = {
  destination: string | null;
  stay: Stay | null;
  guests: GuestCounts;
  hotels: HotelSummary[];
};

export type HotelRoom = {
  id: string;
  name: string;
  description: string;
  pricePerNightCents: number;
  currency: string;
  maxAdults: number;
  maxChildren: number;
  totalRooms: number;
  availableRooms: number;
  fitsGuests: boolean;
  bookable: boolean;
  image: string | null;
  stayTotalCents: number | null;
};

export type HotelDetail = Omit<HotelSummary, "fromPricePerNightCents" | "availableRoomTypes" | "nights" | "lowestStayTotalCents"> & {
  stay: Stay | null;
  rooms: HotelRoom[];
};

export type Contact = {
  name: string;
  phone: string;
  email: string | null;
};

export type PublicUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
};

export type AuthSession = {
  tokenType: "Bearer";
  token: string;
  expiresAt: string;
  user: PublicUser;
};

export type AuthCredentials = {
  email: string;
  password: string;
};

export type BookingSeat = {
  seatNumber: number;
  passengerName: string;
  passengerPhone: string | null;
  priceCents: number;
};

export type BookingBusDetail = {
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  operatorName: string;
  route: { from: string; to: string };
  busClass: string;
  seats: BookingSeat[];
};

export type BookingTrainDetail = {
  travelDate: string;
  departureAt: string;
  arrivalAt: string;
  operatorName: string;
  trainName: string | null;
  trainNumber: string | null;
  route: { from: string; to: string };
  trainClass: string;
  seats: BookingSeat[];
};

export type BookingHotelDetail = {
  hotel: { slug: string; name: string; image: string; address: string; city: string };
  roomType: { id: string; name: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: number;
  adults: number;
  children: number;
  nightlyRateCents: number;
  subtotalCents: number;
};

export type PaymentProvider = "mpesa" | "airtel" | "card" | "whatsapp";

export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export type BookingPayment = {
  id: string;
  provider: string;
  status: string;
  amountCents: number;
  currency: string;
  phone: string | null;
  providerRef: string | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type BookingDetail = {
  id: string;
  reference: string;
  /**
   * Secret that lets a guest (not signed in) open this booking again. Only present in the
   * response that creates a bus booking; the server stores just a hash of it.
   */
  accessToken?: string;
  productType: "bus" | "hotel" | "train";
  status: "pending" | "confirmed" | "cancelled" | "expired";
  currency: string;
  totalCents: number;
  contact: Contact;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  bus?: BookingBusDetail | null;
  train?: BookingTrainDetail | null;
  hotel?: BookingHotelDetail | null;
  payments: BookingPayment[];
};

export type Payment = {
  id: string;
  bookingReference: string;
  provider: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  phone: string | null;
  providerRef: string;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type AdminBooking = {
  id: string;
  reference: string;
  userId: string;
  productType: string;
  status: string;
  currency: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  notes: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  paymentStatus: string | null;
  latestPaymentCreatedAt: string | null;
  travelDate: string | null;
  routeId: string | null;
  routeName: string | null;
  operatorId: string | null;
  operatorName: string | null;
};

export type AdminBookingListResponse = {
  bookings: AdminBooking[];
  total: number;
  page: number;
  pageSize: number;
};

export type TrainStatus = "active" | "inactive" | "cancelled";

export type TrainStation = {
  id: string;
  code: string;
  name: string;
  fullName: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type TrainRoute = {
  id: string;
  originId: string;
  originName: string;
  originCode: string;
  destinationId: string;
  destinationName: string;
  destinationCode: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type Train = {
  id: string;
  trainNumber: string;
  name: string;
  operatorId: string;
  operatorName: string;
  trainType: string;
  seatCapacity: number;
  amenities: string[];
  status: string;
  createdAt: string;
  updatedAt: string;
  scheduleCount: number;
};

export type TrainSchedule = {
  id: string;
  routeId: string;
  routeName: string;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  operatorId: string;
  operatorName: string;
  trainId: string | null;
  trainNumber: string | null;
  trainName: string | null;
  departTime: string;
  arrivalTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  trainClass: string;
  totalSeats: number;
  amenities: string[];
  status: TrainStatus;
  createdAt: string;
  updatedAt: string;
};

export type HealthStatus = {
  status: string;
  service: string;
  version: string;
  database: string;
  time: string;
};

export type Flight = {
  id: string;
  flightNumber: string;
  airline: string;
  airlineCode: string;
  origin: { id: string; name: string; code: string };
  destination: { id: string; name: string; code: string };
  departsAt: string;
  arrivesAt: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  cabinClass: string;
  totalSeats: number;
  seatsAvailable: number;
  amenities: string[];
  image: string | null;
};

export type FlightSearchResult = {
  from: { id: string; name: string; code: string } | null;
  to: { id: string; name: string; code: string } | null;
  departDate: string;
  returnDate: string | null;
  travellers: number;
  cabinClass: string;
  flights: Flight[];
};

export type FlightSearchQuery = {
  from?: string;
  to?: string;
  departDate?: string;
  returnDate?: string;
  travellers?: number;
  cabinClass?: string;
};

/** A bus route as seen by administrators (includes inactive routes and trip counts). */
export type AdminRoute = {
  id: string;
  originId: string;
  originName: string;
  destinationId: string;
  destinationName: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
  status: "active" | "inactive";
  scheduleCount: number;
};

export type PaymentMethod = "whatsapp" | "finoq";

export type PublicPaymentConfig = { method: PaymentMethod; whatsappNumber: string };

export type PaymentSettingsView = {
  method: PaymentMethod;
  whatsappNumber: string;
  whatsappFallback: string;
  finoq: {
    configured: boolean;
    usernameHint: string | null;
    hasPassword: boolean;
    hasSecret: boolean;
    accountId: string;
    channelId: string;
    authPair: "password" | "secret" | null;
    lastTestedAt: string | null;
    unreadable: boolean;
    lastError: { at: string; message: string } | null;
    useCallback: boolean;
  };
};

export type FinoqChannel = {
  id: string;
  type: string;
  shortCode: string;
  accountNumber: string;
  active: boolean;
  description: string;
};

export type FinoqTestResult = {
  ok: boolean;
  message: string;
  authPair: "password" | "secret" | null;
  channels: FinoqChannel[];
  detectedAccountId: string | null;
  channelOk: boolean;
  accountInfo: string | null;
};

export type MpesaPaymentStatus = {
  paymentId: string;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  bookingStatus: string;
};

export type TestPromptResult = {
  accepted: boolean;
  httpStatus: number | null;
  message: string;
  reference: string | null;
  requestSent: Record<string, unknown>;
  answer: unknown;
};

export type TestPromptStatus = {
  verdict: "SUCCESS" | "FAILED" | "PENDING" | "UNKNOWN";
  receipt: string | null;
  sources: { label: string; outcome: string }[];
};
