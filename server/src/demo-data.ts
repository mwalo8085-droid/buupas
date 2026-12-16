/**
 * Demo transport dataset for the BuuPass Express PostgreSQL backend.
 *
 * All registration numbers, bus names, fleet details and schedules are
 * fictional demonstration data. They are not verified real-world fleet
 * information and must not be presented as such.
 */

export type City = {
  id: string;
  name: string;
  county: string;
  country: string;
};

export type Operator = {
  id: string;
  slug: string;
  name: string;
  rating: number;
};

export type Route = {
  id: string;
  originCityId: string;
  destinationCityId: string;
  distanceKm: number | null;
  durationMin: number;
  basePriceCents: number;
  currency: string;
};

export type Bus = {
  id: string;
  registrationNumber: string;
  name: string;
  operatorId: string;
  model: string;
  busType: string;
  seatCapacity: number;
  amenities: string[];
  status: string;
};

export type Schedule = {
  id: string;
  routeId: string;
  operatorId: string;
  busId: string;
  departTime: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  busClass: string;
  totalSeats: number;
  amenities: string[];
  status: string;
};

// ---------------------------------------------------------------------------
// Cities (demo supplement; existing production cities are preserved).
// ---------------------------------------------------------------------------
export const DEMO_CITIES: City[] = [
  {
    id: "city_demo_kitale",
    name: "Kitale",
    county: "Trans Nzoia",
    country: "Kenya",
  },
  {
    id: "city_demo_thika",
    name: "Thika",
    county: "Kiambu",
    country: "Kenya",
  },
];

// ---------------------------------------------------------------------------
// Operators (references to the 3 existing operators).
// ---------------------------------------------------------------------------
export const DEMO_OPERATOR_IDS = [
  "modern-coast",
  "easy-coach",
  "mash",
] as const;

// ---------------------------------------------------------------------------
// Routes: 18 routes connecting existing cities, every operator covered.
// ---------------------------------------------------------------------------
export const DEMO_ROUTES: Route[] = [
  {
    id: "route_demo_nairobi_mombasa",
    originCityId: "nairobi",
    destinationCityId: "mombasa",
    distanceKm: 485,
    durationMin: 480,
    basePriceCents: 150000,
    currency: "KES",
  },
  {
    id: "route_demo_mombasa_nairobi",
    originCityId: "mombasa",
    destinationCityId: "nairobi",
    distanceKm: 485,
    durationMin: 480,
    basePriceCents: 150000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_kisumu",
    originCityId: "nairobi",
    destinationCityId: "kisumu",
    distanceKm: 350,
    durationMin: 390,
    basePriceCents: 160000,
    currency: "KES",
  },
  {
    id: "route_demo_kisumu_nairobi",
    originCityId: "kisumu",
    destinationCityId: "nairobi",
    distanceKm: 350,
    durationMin: 390,
    basePriceCents: 160000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_nakuru",
    originCityId: "nairobi",
    destinationCityId: "nakuru",
    distanceKm: 160,
    durationMin: 180,
    basePriceCents: 80000,
    currency: "KES",
  },
  {
    id: "route_demo_nakuru_nairobi",
    originCityId: "nakuru",
    destinationCityId: "nairobi",
    distanceKm: 160,
    durationMin: 180,
    basePriceCents: 80000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_eldoret",
    originCityId: "nairobi",
    destinationCityId: "eldoret",
    distanceKm: 310,
    durationMin: 330,
    basePriceCents: 140000,
    currency: "KES",
  },
  {
    id: "route_demo_eldoret_nairobi",
    originCityId: "eldoret",
    destinationCityId: "nairobi",
    distanceKm: 310,
    durationMin: 330,
    basePriceCents: 140000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_nyeri",
    originCityId: "nairobi",
    destinationCityId: "nyeri",
    distanceKm: 150,
    durationMin: 150,
    basePriceCents: 60000,
    currency: "KES",
  },
  {
    id: "route_demo_nyeri_nairobi",
    originCityId: "nyeri",
    destinationCityId: "nairobi",
    distanceKm: 150,
    durationMin: 150,
    basePriceCents: 60000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_kampala",
    originCityId: "nairobi",
    destinationCityId: "kampala",
    distanceKm: 660,
    durationMin: 840,
    basePriceCents: 350000,
    currency: "KES",
  },
  {
    id: "route_demo_kampala_nairobi",
    originCityId: "kampala",
    destinationCityId: "nairobi",
    distanceKm: 660,
    durationMin: 840,
    basePriceCents: 350000,
    currency: "KES",
  },
  {
    id: "route_demo_nairobi_thika",
    originCityId: "nairobi",
    destinationCityId: "city_demo_thika",
    distanceKm: 45,
    durationMin: 60,
    basePriceCents: 35000,
    currency: "KES",
  },
  {
    id: "route_demo_thika_nairobi",
    originCityId: "city_demo_thika",
    destinationCityId: "nairobi",
    distanceKm: 45,
    durationMin: 60,
    basePriceCents: 35000,
    currency: "KES",
  },
  {
    id: "route_demo_mombasa_malindi",
    originCityId: "mombasa",
    destinationCityId: "malindi",
    distanceKm: 120,
    durationMin: 120,
    basePriceCents: 60000,
    currency: "KES",
  },
  {
    id: "route_demo_malindi_mombasa",
    originCityId: "malindi",
    destinationCityId: "mombasa",
    distanceKm: 120,
    durationMin: 120,
    basePriceCents: 60000,
    currency: "KES",
  },
  {
    id: "route_demo_kisumu_kitale",
    originCityId: "kisumu",
    destinationCityId: "city_demo_kitale",
    distanceKm: 400,
    durationMin: 420,
    basePriceCents: 160000,
    currency: "KES",
  },
  {
    id: "route_demo_kitale_kisumu",
    originCityId: "city_demo_kitale",
    destinationCityId: "kisumu",
    distanceKm: 400,
    durationMin: 420,
    basePriceCents: 160000,
    currency: "KES",
  },
];

// ---------------------------------------------------------------------------
// Buses: 18 demo buses, 6 per operator. Deterministic IDs and fictional
// "BUU-DEMO-" registrations.
// ---------------------------------------------------------------------------
export const DEMO_BUSES: Bus[] = [
  // Modern Coast
  {
    id: "bus_demo_modern_coast_01",
    registrationNumber: "BUU-DEMO-MC-01",
    name: "Demo Modern Coast Express",
    operatorId: "modern-coast",
    model: "Volvo B8R",
    busType: "luxury",
    seatCapacity: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_modern_coast_02",
    registrationNumber: "BUU-DEMO-MC-02",
    name: "Demo Modern Coast Cruiser",
    operatorId: "modern-coast",
    model: "Volvo B11R",
    busType: "vip",
    seatCapacity: 36,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_modern_coast_03",
    registrationNumber: "BUU-DEMO-MC-03",
    name: "Demo Modern Coast Liner",
    operatorId: "modern-coast",
    model: "Scania K360",
    busType: "economy",
    seatCapacity: 49,
    amenities: ["wifi", "usb", "ac", "luggage"],
    status: "active",
  },
  {
    id: "bus_demo_modern_coast_04",
    registrationNumber: "BUU-DEMO-MC-04",
    name: "Demo Modern Coast Shuttle",
    operatorId: "modern-coast",
    model: "Isuzu Nissan",
    busType: "standard",
    seatCapacity: 36,
    amenities: ["wifi", "usb", "ac"],
    status: "active",
  },
  {
    id: "bus_demo_modern_coast_05",
    registrationNumber: "BUU-DEMO-MC-05",
    name: "Demo Modern Coast Intercity",
    operatorId: "modern-coast",
    model: "Scania K360",
    busType: "vip",
    seatCapacity: 49,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_modern_coast_06",
    registrationNumber: "BUU-DEMO-MC-06",
    name: "Demo Modern Coast Town",
    operatorId: "modern-coast",
    model: "Volvo B7R",
    busType: "standard",
    seatCapacity: 44,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  // Easy Coach
  {
    id: "bus_demo_easy_coach_01",
    registrationNumber: "BUU-DEMO-EC-01",
    name: "Demo Easy Coach Shuttle",
    operatorId: "easy-coach",
    model: "Isuzu Nissan",
    busType: "standard",
    seatCapacity: 36,
    amenities: ["wifi", "usb", "ac"],
    status: "active",
  },
  {
    id: "bus_demo_easy_coach_02",
    registrationNumber: "BUU-DEMO-EC-02",
    name: "Demo Easy Coach Intercity",
    operatorId: "easy-coach",
    model: "Scania K360",
    busType: "vip",
    seatCapacity: 49,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_easy_coach_03",
    registrationNumber: "BUU-DEMO-EC-03",
    name: "Demo Easy Coach City",
    operatorId: "easy-coach",
    model: "Volvo B8R",
    busType: "luxury",
    seatCapacity: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_easy_coach_04",
    registrationNumber: "BUU-DEMO-EC-04",
    name: "Demo Easy Coach Liner",
    operatorId: "easy-coach",
    model: "Volvo B7R",
    busType: "standard",
    seatCapacity: 44,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  {
    id: "bus_demo_easy_coach_05",
    registrationNumber: "BUU-DEMO-EC-05",
    name: "Demo Easy Coach Town",
    operatorId: "easy-coach",
    model: "Isuzu Nissan",
    busType: "economy",
    seatCapacity: 49,
    amenities: ["usb", "ac"],
    status: "active",
  },
  {
    id: "bus_demo_easy_coach_06",
    registrationNumber: "BUU-DEMO-EC-06",
    name: "Demo Easy Coach Express",
    operatorId: "easy-coach",
    model: "Scania K360",
    busType: "vip",
    seatCapacity: 36,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  // Mash East Africa
  {
    id: "bus_demo_mash_01",
    registrationNumber: "BUU-DEMO-MS-01",
    name: "Demo Mash Premier",
    operatorId: "mash",
    model: "Scania K360",
    busType: "vip",
    seatCapacity: 49,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_mash_02",
    registrationNumber: "BUU-DEMO-MS-02",
    name: "Demo Mash Express",
    operatorId: "mash",
    model: "Volvo B7R",
    busType: "standard",
    seatCapacity: 44,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  {
    id: "bus_demo_mash_03",
    registrationNumber: "BUU-DEMO-MS-03",
    name: "Demo Mash Town",
    operatorId: "mash",
    model: "Isuzu Nissan",
    busType: "economy",
    seatCapacity: 36,
    amenities: ["usb", "ac"],
    status: "active",
  },
  {
    id: "bus_demo_mash_04",
    registrationNumber: "BUU-DEMO-MS-04",
    name: "Demo Mash Intercity",
    operatorId: "mash",
    model: "Scania K360",
    busType: "luxury",
    seatCapacity: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "bus_demo_mash_05",
    registrationNumber: "BUU-DEMO-MS-05",
    name: "Demo Mash Cruiser",
    operatorId: "mash",
    model: "Volvo B8R",
    busType: "standard",
    seatCapacity: 44,
    amenities: ["wifi", "usb", "ac"],
    status: "active",
  },
  {
    id: "bus_demo_mash_06",
    registrationNumber: "BUU-DEMO-MS-06",
    name: "Demo Mash Liner",
    operatorId: "mash",
    model: "Scania K360",
    busType: "economy",
    seatCapacity: 49,
    amenities: ["wifi", "usb", "ac", "luggage"],
    status: "active",
  },
];

// ---------------------------------------------------------------------------
// Schedules: 18 schedules (one per route), each assigned to a compatible bus.
// Departure times are HH:MM TEXT as used by the schedules table.
// ---------------------------------------------------------------------------
export const DEMO_SCHEDULES: Schedule[] = [
  // Modern Coast
  {
    id: "sch_demo_nairobi_mombasa_01",
    routeId: "route_demo_nairobi_mombasa",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_01",
    departTime: "06:30",
    durationMin: 480,
    priceCents: 150000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_mombasa_nairobi_01",
    routeId: "route_demo_mombasa_nairobi",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_02",
    departTime: "09:00",
    durationMin: 480,
    priceCents: 177000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 36,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_nairobi_kisumu_01",
    routeId: "route_demo_nairobi_kisumu",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_03",
    departTime: "14:30",
    durationMin: 390,
    priceCents: 160000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_kisumu_nairobi_01",
    routeId: "route_demo_kisumu_nairobi",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_04",
    departTime: "21:30",
    durationMin: 390,
    priceCents: 160000,
    currency: "KES",
    busClass: "Economy",
    totalSeats: 36,
    amenities: ["wifi", "usb", "ac", "luggage"],
    status: "active",
  },
  {
    id: "sch_demo_nairobi_nakuru_01",
    routeId: "route_demo_nairobi_nakuru",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_05",
    departTime: "06:30",
    durationMin: 180,
    priceCents: 80000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 36,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_nakuru_nairobi_01",
    routeId: "route_demo_nakuru_nairobi",
    operatorId: "modern-coast",
    busId: "bus_demo_modern_coast_06",
    departTime: "09:00",
    durationMin: 180,
    priceCents: 80000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  // Easy Coach
  {
    id: "sch_demo_nairobi_eldoret_01",
    routeId: "route_demo_nairobi_eldoret",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_01",
    departTime: "06:30",
    durationMin: 330,
    priceCents: 140000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 36,
    amenities: ["wifi", "usb", "ac"],
    status: "active",
  },
  {
    id: "sch_demo_eldoret_nairobi_01",
    routeId: "route_demo_eldoret_nairobi",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_02",
    departTime: "09:00",
    durationMin: 330,
    priceCents: 165000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 49,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_nairobi_nyeri_01",
    routeId: "route_demo_nairobi_nyeri",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_03",
    departTime: "14:30",
    durationMin: 150,
    priceCents: 60000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_nyeri_nairobi_01",
    routeId: "route_demo_nyeri_nairobi",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_04",
    departTime: "21:30",
    durationMin: 150,
    priceCents: 71000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 36,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  {
    id: "sch_demo_nairobi_thika_01",
    routeId: "route_demo_nairobi_thika",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_05",
    departTime: "06:30",
    durationMin: 60,
    priceCents: 35000,
    currency: "KES",
    busClass: "Economy",
    totalSeats: 49,
    amenities: ["usb", "ac"],
    status: "active",
  },
  {
    id: "sch_demo_thika_nairobi_01",
    routeId: "route_demo_thika_nairobi",
    operatorId: "easy-coach",
    busId: "bus_demo_easy_coach_06",
    departTime: "09:00",
    durationMin: 60,
    priceCents: 41000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 36,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  // Mash East Africa
  {
    id: "sch_demo_nairobi_kampala_01",
    routeId: "route_demo_nairobi_kampala",
    operatorId: "mash",
    busId: "bus_demo_mash_01",
    departTime: "06:30",
    durationMin: 840,
    priceCents: 350000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_kampala_nairobi_01",
    routeId: "route_demo_kampala_nairobi",
    operatorId: "mash",
    busId: "bus_demo_mash_02",
    departTime: "09:00",
    durationMin: 840,
    priceCents: 322000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 36,
    amenities: ["wifi", "ac", "luggage"],
    status: "active",
  },
  {
    id: "sch_demo_mombasa_malindi_01",
    routeId: "route_demo_mombasa_malindi",
    operatorId: "mash",
    busId: "bus_demo_mash_03",
    departTime: "14:30",
    durationMin: 120,
    priceCents: 60000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 36,
    amenities: ["usb", "ac"],
    status: "active",
  },
  {
    id: "sch_demo_malindi_mombasa_01",
    routeId: "route_demo_malindi_mombasa",
    operatorId: "mash",
    busId: "bus_demo_mash_04",
    departTime: "21:30",
    durationMin: 120,
    priceCents: 71000,
    currency: "KES",
    busClass: "VIP",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac", "reclining_seats"],
    status: "active",
  },
  {
    id: "sch_demo_kisumu_kitale_01",
    routeId: "route_demo_kisumu_kitale",
    operatorId: "mash",
    busId: "bus_demo_mash_05",
    departTime: "06:30",
    durationMin: 420,
    priceCents: 160000,
    currency: "KES",
    busClass: "Executive",
    totalSeats: 44,
    amenities: ["wifi", "usb", "ac"],
    status: "active",
  },
  {
    id: "sch_demo_kitale_kisumu_01",
    routeId: "route_demo_kitale_kisumu",
    operatorId: "mash",
    busId: "bus_demo_mash_06",
    departTime: "09:00",
    durationMin: 420,
    priceCents: 160000,
    currency: "KES",
    busClass: "Economy",
    totalSeats: 49,
    amenities: ["wifi", "usb", "ac", "luggage"],
    status: "active",
  },
];
