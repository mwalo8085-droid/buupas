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

export type Trip = {
  scheduleId: string;
  operator: { id: string; name: string; rating: number };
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

export type OtpChallenge = {
  challengeId: string;
  channel: "email" | "sms";
  sentTo: string;
  expiresAt: string;
  /** Present outside production so the sandbox flow can be completed. */
  devCode?: string;
};

export type AuthSession = {
  tokenType: "Bearer";
  token: string;
  expiresAt: string;
  user: PublicUser;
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

export type PaymentProvider = "mpesa" | "airtel" | "card";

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
  productType: "bus" | "hotel";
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

export type HealthStatus = {
  status: string;
  service: string;
  version: string;
  database: string;
  time: string;
};
