const TIMES = ["06:30", "09:00", "14:30", "21:30"] as const;
const BUS_CLASSES = ["Executive", "VIP", "Economy"] as const;
const SEAT_COUNTS = [44, 36, 49] as const;
const PRICE_MULTIPLIERS = [1, 1.18, 0.92] as const;

const CITIES: [id: string, name: string, county: string | null, country: string][] = [
  ["nairobi", "Nairobi", "Nairobi County", "Kenya"],
  ["mombasa", "Mombasa", "Mombasa County", "Kenya"],
  ["kisumu", "Kisumu", "Kisumu County", "Kenya"],
  ["nakuru", "Nakuru", "Nakuru County", "Kenya"],
  ["eldoret", "Eldoret", "Uasin Gishu County", "Kenya"],
  ["nyeri", "Nyeri", "Nyeri County", "Kenya"],
  ["meru", "Meru", "Meru County", "Kenya"],
  ["thika", "Thika", "Kiambu County", "Kenya"],
  ["kakamega", "Kakamega", "Kakamega County", "Kenya"],
  ["kitale", "Kitale", "Trans Nzoia County", "Kenya"],
  ["malindi", "Malindi", "Kilifi County", "Kenya"],
  ["diani", "Diani", "Kwale County", "Kenya"],
  ["naivasha", "Naivasha", "Nakuru County", "Kenya"],
  ["kilifi", "Kilifi", "Kilifi County", "Kenya"],
  ["lamu", "Lamu", "Lamu County", "Kenya"],
  ["busia", "Busia", "Busia County", "Kenya"],
  ["kampala", "Kampala", "Central Region", "Uganda"],
  ["jinja", "Jinja", "Eastern Region", "Uganda"],
  ["arusha", "Arusha", "Arusha Region", "Tanzania"],
  ["dar-es-salaam", "Dar es Salaam", "Dar es Salaam Region", "Tanzania"],
  ["kigali", "Kigali", "Kigali Province", "Rwanda"],
  ["dubai", "Dubai", "Dubai", "United Arab Emirates"],
  ["cape-town", "Cape Town", "Western Cape", "South Africa"],
];

/** [origin, destination, distanceKm, durationMin, basePriceCents] */
const ROUTES: [string, string, number, number, number][] = [
  ["nairobi", "mombasa", 485, 480, 150000],
  ["mombasa", "nairobi", 485, 480, 150000],
  ["nairobi", "kisumu", 350, 390, 160000],
  ["kisumu", "nairobi", 350, 390, 160000],
  ["nairobi", "nakuru", 160, 180, 80000],
  ["nakuru", "nairobi", 160, 180, 80000],
  ["nairobi", "eldoret", 310, 330, 140000],
  ["eldoret", "nairobi", 310, 330, 140000],
  ["nairobi", "nyeri", 150, 150, 60000],
  ["nairobi", "meru", 225, 210, 80000],
  ["nairobi", "thika", 45, 60, 35000],
  ["nairobi", "kakamega", 400, 420, 160000],
  ["nairobi", "kitale", 380, 450, 170000],
  ["nairobi", "malindi", 560, 540, 180000],
  ["nairobi", "diani", 500, 570, 200000],
  ["nairobi", "naivasha", 90, 120, 50000],
  ["mombasa", "malindi", 120, 120, 60000],
  ["mombasa", "diani", 35, 60, 40000],
  ["mombasa", "kilifi", 75, 90, 45000],
  ["kisumu", "nakuru", 190, 210, 90000],
  ["nakuru", "eldoret", 160, 180, 70000],
  ["nairobi", "kampala", 660, 840, 350000],
  ["nairobi", "arusha", 290, 480, 260000],
  ["nairobi", "busia", 430, 480, 190000],
  ["kampala", "jinja", 80, 120, 70000],
];

const OPERATORS: [slug: string, name: string, rating: number][] = [
  ["modern-coast", "Modern Coast", 4.6],
  ["easy-coach", "Easy Coach", 4.4],
  ["mash", "Mash East Africa", 4.5],
  ["guardian", "Guardian Angel", 4.3],
  ["super-metro", "Super Metro", 4.2],
  ["nairobi-express", "Nairobi Express", 4.1],
  ["coastline", "Coastline Safaris", 4.7],
];

const AMENITIES = [
  ["wifi", "usb", "ac", "reclining_seats"],
  ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
  ["usb", "ac", "luggage"],
];

type SeedHotel = {
  slug: string;
  name: string;
  cityId: string;
  address: string;
  description: string;
  stars: number;
  rating: number;
  reviews: number;
  image: string;
  amenities: string[];
  rooms: [
    name: string,
    description: string,
    priceCents: number,
    maxAdults: number,
    maxChildren: number,
    totalRooms: number,
  ][];
};

const HOTELS: SeedHotel[] = [
  {
    slug: "nairobi-skyline-hotel",
    name: "Nairobi Skyline Hotel",
    cityId: "nairobi",
    address: "Kenyatta Avenue, Nairobi CBD",
    description:
      "A polished city hotel a short walk from the central business district, with a rooftop pool and views over Nairobi.",
    stars: 4,
    rating: 4.6,
    reviews: 1284,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "parking", "gym", "pool", "airport_shuttle"],
    rooms: [
      ["Standard Double", "One queen bed, city view, breakfast included.", 950000, 2, 1, 24],
      ["Deluxe King", "King bed, work desk and skyline view.", 1350000, 2, 1, 16],
      ["Executive Suite", "Separate lounge, king bed and evening turndown.", 2100000, 3, 2, 6],
    ],
  },
  {
    slug: "westlands-garden-suites",
    name: "Westlands Garden Suites",
    cityId: "nairobi",
    address: "Ring Road Westlands, Nairobi",
    description:
      "Quiet garden suites in the heart of Westlands, close to restaurants and offices, with a sunny breakfast terrace.",
    stars: 4,
    rating: 4.4,
    reviews: 733,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "parking", "kitchenette"],
    rooms: [
      ["Studio Suite", "Open-plan studio with kitchenette and garden access.", 1100000, 2, 1, 18],
      ["One-Bedroom Suite", "Separate bedroom and lounge with kitchenette.", 1650000, 3, 2, 10],
    ],
  },
  {
    slug: "mombasa-beachfront-resort",
    name: "Mombasa Beachfront Resort",
    cityId: "mombasa",
    address: "Nyali Beach, Mombasa",
    description:
      "Beachfront resort with two pools, ocean-view rooms and direct access to the white sands of Nyali.",
    stars: 5,
    rating: 4.8,
    reviews: 2041,
    image: "/hotels/mombasa.jpg",
    amenities: ["wifi", "breakfast", "pool", "beach_access", "spa", "restaurant"],
    rooms: [
      ["Garden View Room", "Twin beds, garden terrace and breakfast.", 1450000, 2, 1, 30],
      [
        "Ocean View Room",
        "King bed with private balcony facing the Indian Ocean.",
        1950000,
        2,
        2,
        22,
      ],
      [
        "Beachfront Suite",
        "Two-room suite steps from the beach with butler service.",
        3200000,
        4,
        2,
        8,
      ],
    ],
  },
  {
    slug: "diani-palm-villas",
    name: "Diani Palm Villas",
    cityId: "diani",
    address: "Diani Beach Road, Kwale",
    description:
      "Private palm-shaded villas a few minutes from Diani Beach, each with a plunge pool and outdoor dining.",
    stars: 5,
    rating: 4.7,
    reviews: 612,
    image: "/hotels/mombasa.jpg",
    amenities: ["wifi", "breakfast", "private_pool", "beach_access", "kitchenette"],
    rooms: [
      ["Palm Villa", "One-bedroom villa with plunge pool and garden.", 2200000, 2, 1, 10],
      ["Family Villa", "Two bedrooms, private pool and outdoor dining.", 3600000, 4, 3, 5],
    ],
  },
  {
    slug: "kisumu-lakeside-hotel",
    name: "Kisumu Lakeside Hotel",
    cityId: "kisumu",
    address: "Oginga Odinga Street, Kisumu",
    description:
      "Comfortable lakeside base for business and leisure travellers, with views of Lake Victoria from the terrace.",
    stars: 4,
    rating: 4.3,
    reviews: 498,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "parking", "restaurant"],
    rooms: [
      ["Standard Room", "Double bed, lake-facing terrace and breakfast.", 750000, 2, 1, 20],
      ["Lake View King", "King bed with balcony over the lake.", 1050000, 2, 1, 12],
    ],
  },
  {
    slug: "naivasha-rift-lodge",
    name: "Naivasha Rift Lodge",
    cityId: "naivasha",
    address: "Moi South Lake Road, Naivasha",
    description:
      "Relaxed lodge minutes from Lake Naivasha with boat rides, birdwatching and a firelit dining room.",
    stars: 4,
    rating: 4.5,
    reviews: 359,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "parking", "boat_rides", "restaurant"],
    rooms: [
      ["Garden Cottage", "Cottage with garden veranda and breakfast.", 1200000, 2, 1, 12],
      ["Lake View Cottage", "Two-bedroom cottage overlooking the lake.", 1900000, 4, 2, 6],
    ],
  },
  {
    slug: "nakuru-city-hotel",
    name: "Nakuru City Hotel",
    cityId: "nakuru",
    address: "Kenyatta Avenue, Nakuru",
    description:
      "Practical city hotel near Nakuru's business district and a short drive from Lake Nakuru National Park.",
    stars: 3,
    rating: 4.1,
    reviews: 274,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "parking"],
    rooms: [
      ["Standard Twin", "Two single beds with breakfast.", 620000, 2, 1, 22],
      ["Family Room", "One double and two singles for up to four guests.", 980000, 4, 2, 8],
    ],
  },
  {
    slug: "eldoret-highland-inn",
    name: "Eldoret Highland Inn",
    cityId: "eldoret",
    address: "Uganda Road, Eldoret",
    description:
      "Warm highland inn with spacious rooms, a gym and easy access to Eldoret town and the airport road.",
    stars: 3,
    rating: 4.2,
    reviews: 311,
    image: "/hotels/eldoret.png",
    amenities: ["wifi", "breakfast", "gym", "parking"],
    rooms: [
      ["Standard Double", "Double bed, desk and breakfast.", 580000, 2, 1, 25],
      ["Business King", "King bed, lounge chair and late checkout.", 850000, 2, 1, 10],
    ],
  },
  {
    slug: "malindi-coral-resort",
    name: "Malindi Coral Resort",
    cityId: "malindi",
    address: "Malindi Marine Park Road, Malindi",
    description:
      "Low-rise coral-stone resort beside the marine park, with snorkelling, a pool and Swahili seafood dining.",
    stars: 4,
    rating: 4.4,
    reviews: 507,
    image: "/hotels/mombasa.jpg",
    amenities: ["wifi", "breakfast", "pool", "beach_access", "snorkelling"],
    rooms: [
      ["Coral Room", "Double bed with garden view.", 1250000, 2, 1, 20],
      ["Sea View Room", "King bed with balcony over the reef.", 1750000, 2, 2, 14],
    ],
  },
  {
    slug: "kampala-city-suites",
    name: "Kampala City Suites",
    cityId: "kampala",
    address: "Nakasero Hill, Kampala",
    description:
      "Modern suites on Nakasero Hill within walking distance of Kampala's government and business district.",
    stars: 4,
    rating: 4.4,
    reviews: 188,
    image: "/hotels/nairobi.jpg",
    amenities: ["wifi", "breakfast", "gym", "airport_shuttle"],
    rooms: [
      ["City Studio", "Studio with kitchenette and city view.", 1350000, 2, 1, 15],
      ["Executive Suite", "One-bedroom suite with lounge and breakfast.", 2050000, 3, 2, 8],
    ],
  },
  {
    slug: "dubai-marina-towers",
    name: "Dubai Marina Towers",
    cityId: "dubai",
    address: "Marina Walk, Dubai Marina",
    description:
      "Marina-front apartment hotel with skyline views, an infinity pool and direct access to the promenade.",
    stars: 5,
    rating: 4.7,
    reviews: 3120,
    image: "/hotels/dubai.jpg",
    amenities: ["wifi", "pool", "gym", "kitchenette", "beach_access"],
    rooms: [
      ["Marina Studio", "Studio apartment with balcony and marina view.", 4800000, 2, 1, 40],
      ["Skyline Suite", "One-bedroom suite on a high floor with skyline view.", 6900000, 3, 2, 25],
    ],
  },
  {
    slug: "cape-town-table-view",
    name: "Cape Town Table View Hotel",
    cityId: "cape-town",
    address: "Buitengracht Street, Cape Town",
    description:
      "Design-led hotel at the foot of Table Mountain, a short walk from the V&A Waterfront shuttle stop.",
    stars: 5,
    rating: 4.8,
    reviews: 1875,
    image: "/hotels/cape-town.jpg",
    amenities: ["wifi", "breakfast", "pool", "spa", "restaurant"],
    rooms: [
      ["Table View Room", "Queen bed with Table Mountain view.", 3900000, 2, 1, 32],
      [
        "Mountain Suite",
        "Corner suite with panoramic mountain and harbour views.",
        6200000,
        3,
        2,
        12,
      ],
    ],
  },
];

/** Minimal query interface satisfied by `pg.Pool`, `pg.PoolClient` and `pg.Client`. */
export type SeedExecutor = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: unknown[]; rowCount?: number | null }>;
};

type Param = string | number | null;

const BUSES: [string, string, string, string, string, number, string[], string][] = [
  [
    "KCB 123A",
    "Modern Coach Express",
    "modern-coast",
    "Volvo B8R",
    "luxury",
    44,
    ["wifi", "usb", "ac", "reclining_seats"],
    "active",
  ],
  [
    "KCC 456B",
    "EasyRide Shuttle",
    "easy-coach",
    "Isuzu Nissan",
    "standard",
    36,
    ["wifi", "usb", "ac"],
    "active",
  ],
  [
    "KCD 789C",
    "Mash Premier",
    "mash",
    "Scania K360",
    "vip",
    49,
    ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    "active",
  ],
  [
    "KCE 101D",
    "Guardian Express",
    "guardian",
    "Volvo B7R",
    "standard",
    44,
    ["wifi", "ac", "luggage"],
    "maintenance",
  ],
  [
    "KCF 202E",
    "Super Metro City",
    "super-metro",
    "Isuzu Nissan",
    "economy",
    49,
    ["usb", "ac"],
    "active",
  ],
  [
    "KCG 303F",
    "Nairobi Express",
    "nairobi-express",
    "Scania K360",
    "luxury",
    44,
    ["wifi", "usb", "ac", "reclining_seats"],
    "active",
  ],
  [
    "KCH 404G",
    "Coastline Safaris",
    "coastline",
    "Volvo B8R",
    "vip",
    36,
    ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    "inactive",
  ],
];

const TRAIN_STATIONS: [string, string, string, string][] = [
  ["NBO", "Nairobi", "Nairobi Terminus", "active"],
  ["MBA", "Mombasa", "Mombasa Terminus", "active"],
  ["SYK", "Syokimau", "Syokimau Railway Station", "active"],
  ["ATH", "Athi River", "Athi River Railway Station", "active"],
  ["MRK", "Mariakani", "Mariakani Railway Station", "active"],
  ["MTA", "Mtito Andei", "Mtito Andei Railway Station", "active"],
  ["VOI", "Voi", "Voi Railway Station", "active"],
  ["EML", "Emali", "Emali Railway Station", "active"],
  ["KBZ", "Kibwezi", "Kibwezi Railway Station", "active"],
];

const TRAIN_ROUTES: [string, string, number, number, number][] = [
  ["NBO", "MBA", 485, 480, 150000],
  ["MBA", "NBO", 485, 480, 150000],
  ["NBO", "SYK", 30, 30, 30000],
  ["SYK", "NBO", 30, 30, 30000],
  ["NBO", "ATH", 60, 60, 50000],
  ["ATH", "NBO", 60, 60, 50000],
  ["NBO", "VOI", 340, 330, 140000],
  ["VOI", "NBO", 340, 330, 140000],
  ["MBA", "VOI", 145, 120, 60000],
  ["VOI", "MBA", 145, 120, 60000],
  ["NBO", "MTA", 240, 240, 100000],
  ["MTA", "NBO", 240, 240, 100000],
  ["NBO", "MRK", 480, 420, 160000],
  ["MRK", "NBO", 480, 420, 160000],
  ["NBO", "EML", 120, 120, 60000],
  ["EML", "NBO", 120, 120, 60000],
  ["NBO", "KBZ", 200, 210, 90000],
  ["KBZ", "NBO", 200, 210, 90000],
];

const TRAINS: [string, string, string, number, string[], string][] = [
  [
    "SCR001",
    "Madaraka Express",
    "inter-county",
    44,
    ["wifi", "usb", "ac", "reclining_seats"],
    "active",
  ],
  [
    "SCR002",
    "Madaraka Express",
    "express",
    49,
    ["wifi", "usb", "ac", "refreshments", "reclining_seats"],
    "active",
  ],
  ["SCR003", "Madaraka Express", "express", 44, ["wifi", "ac", "luggage"], "active"],
  ["SCR004", "Madaraka Express", "leisure", 44, ["wifi", "usb", "ac", "reclining_seats"], "active"],
  ["SCR005", "Madaraka Express", "inter-county", 36, ["wifi", "usb", "ac"], "active"],
];

/**
 * Loads the reference data the app needs to work (cities, operators, routes, schedules,
 * hotels, buses and the train network). Every insert uses ON CONFLICT DO NOTHING, so the
 * seed is safe to run any number of times and never overwrites edits made in the admin area.
 */
export async function seedDatabase(db: SeedExecutor): Promise<void> {
  const createdAt = new Date().toISOString();
  const insert = async (sql: string, params: Param[]) => {
    await db.query(sql, params);
  };

  for (const [id, name, county, country] of CITIES) {
    await insert(
      "INSERT INTO cities (id, name, county, country, created_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
      [id, name, county, country, createdAt],
    );
  }

  for (const [slug, name, rating] of OPERATORS) {
    await insert(
      "INSERT INTO operators (id, slug, name, rating, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5) ON CONFLICT DO NOTHING",
      [slug, slug, name, rating, createdAt],
    );
  }

  for (const [
    routeIndex,
    [origin, destination, distanceKm, durationMin, basePriceCents],
  ] of ROUTES.entries()) {
    const routeId = `rt_${origin}_${destination}`;
    await insert(
      "INSERT INTO routes (id, origin_city_id, destination_city_id, distance_km, duration_min, base_price_cents, currency, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, 'KES', $7, $7) ON CONFLICT DO NOTHING",
      [routeId, origin, destination, distanceKm, durationMin, basePriceCents, createdAt],
    );

    for (let k = 0; k < 3; k += 1) {
      const operator = OPERATORS[(routeIndex + k) % OPERATORS.length];
      await insert(
        `INSERT INTO schedules
           (id, route_id, operator_id, depart_time, duration_min, price_cents, currency, bus_class, total_seats, amenities, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'KES', $7, $8, $9, $10, $10)
         ON CONFLICT DO NOTHING`,
        [
          `sch_${origin}_${destination}_${k + 1}`,
          routeId,
          operator[0],
          TIMES[(routeIndex + k) % TIMES.length],
          durationMin,
          Math.round((basePriceCents * PRICE_MULTIPLIERS[k]) / 1000) * 1000,
          BUS_CLASSES[k],
          SEAT_COUNTS[k],
          JSON.stringify(AMENITIES[k]),
          createdAt,
        ],
      );
    }
  }

  for (const hotel of HOTELS) {
    const hotelId = `htl_${hotel.slug.replace(/-/g, "_")}`;
    await insert(
      `INSERT INTO hotels
         (id, slug, name, city_id, address, description, star_rating, guest_rating, review_count, image, amenities, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT DO NOTHING`,
      [
        hotelId,
        hotel.slug,
        hotel.name,
        hotel.cityId,
        hotel.address,
        hotel.description,
        hotel.stars,
        hotel.rating,
        hotel.reviews,
        hotel.image,
        JSON.stringify(hotel.amenities),
        createdAt,
      ],
    );

    for (const [
      index,
      [name, description, priceCents, maxAdults, maxChildren, totalRooms],
    ] of hotel.rooms.entries()) {
      await insert(
        `INSERT INTO room_types
           (id, hotel_id, name, description, price_per_night_cents, currency, max_adults, max_children, total_rooms, image)
         VALUES ($1, $2, $3, $4, $5, 'KES', $6, $7, $8, $9)
         ON CONFLICT DO NOTHING`,
        [
          `rm_${hotel.slug.replace(/-/g, "_")}_${index + 1}`,
          hotelId,
          name,
          description,
          priceCents,
          maxAdults,
          maxChildren,
          totalRooms,
          hotel.image,
        ],
      );
    }
  }

  // Buses (linked to operators by slug).
  const operatorRows = (await db.query("SELECT id, slug FROM operators")).rows as {
    id: string;
    slug: string;
  }[];
  const operatorBySlug = new Map(operatorRows.map((row) => [row.slug, row.id]));
  for (const [reg, name, operatorSlug, model, busType, capacity, amenities, status] of BUSES) {
    const operatorId = operatorBySlug.get(operatorSlug);
    if (!operatorId) continue;
    await insert(
      `INSERT INTO buses
         (id, registration_number, name, operator_id, model, bus_type, seat_capacity, amenities, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       ON CONFLICT DO NOTHING`,
      [
        crypto.randomUUID(),
        reg,
        name,
        operatorId,
        model,
        busType,
        capacity,
        JSON.stringify(amenities),
        status,
        createdAt,
      ],
    );
  }

  // Train network (Madaraka Express).
  for (const [code, name, fullName, status] of TRAIN_STATIONS) {
    await insert(
      `INSERT INTO train_stations (id, code, name, full_name, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6)
       ON CONFLICT DO NOTHING`,
      [crypto.randomUUID(), code, name, fullName, status, createdAt],
    );
  }

  const stationRows = (await db.query("SELECT id, code FROM train_stations")).rows as {
    id: string;
    code: string;
  }[];
  const stationByCode = new Map(stationRows.map((row) => [row.code, row.id]));
  for (const [originCode, destCode, distanceKm, durationMin, basePriceCents] of TRAIN_ROUTES) {
    const originId = stationByCode.get(originCode);
    const destId = stationByCode.get(destCode);
    if (!originId || !destId) continue;
    await insert(
      `INSERT INTO train_routes
         (id, origin_station_id, destination_station_id, distance_km, duration_min, base_price_cents, currency, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'KES', 'active', $7, $7)
       ON CONFLICT DO NOTHING`,
      [crypto.randomUUID(), originId, destId, distanceKm, durationMin, basePriceCents, createdAt],
    );
  }

  const trainOperatorId = operatorBySlug.get("modern-coast");
  if (trainOperatorId) {
    for (const [trainNumber, name, trainType, capacity, amenities, status] of TRAINS) {
      await insert(
        `INSERT INTO trains
           (id, train_number, name, operator_id, train_type, seat_capacity, amenities, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
         ON CONFLICT DO NOTHING`,
        [
          crypto.randomUUID(),
          trainNumber,
          name,
          trainOperatorId,
          trainType,
          capacity,
          JSON.stringify(amenities),
          status,
          createdAt,
        ],
      );
    }
  }
}
