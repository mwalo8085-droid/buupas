# BuuPass API (v1)

Backend for the BuuPass travel booking site: bus trips, hotels, OTP accounts,
bookings, and simulated M-PESA / Airtel Money / card payments.

The API lives in the same Next.js app under `src/app/api/v1`. It uses Node's
built-in SQLite (`node:sqlite`) and has no runtime dependencies beyond Next.js.

> The frontend is wired to this API through `src/lib/api.ts` (browser and server
> safe). Session state is the `buupass_session` httpOnly cookie set by OTP
> verification; bearer tokens are also accepted for API clients.

## Conventions

- Base URL: `http://localhost:3000/api/v1`
- Requests and responses are JSON (`Content-Type: application/json`).
- Money is an integer in **minor currency units** (KES cents). `150000` = KES 1,500.00.
- Dates use `YYYY-MM-DD`; timestamps are ISO 8601 UTC strings.
- Successful responses wrap their payload in a named key (`cities`, `trips`,
  `hotel`, `booking`, `payment`, ...). Creation returns `201`.
- Errors use:

```json
{
  "error": {
    "code": "seat_unavailable",
    "message": "Some of the selected seats are already booked.",
    "details": { "seats": [12] }
  }
}
```

| Status | Meaning |
| --- | --- |
| 400 | Validation error (`code: "invalid_request"`) |
| 401 | Missing/expired session, bad OTP (`unauthorized`) |
| 403 | Reserved for ownership checks that can be surfaced |
| 404 | Unknown trip, hotel, booking or payment |
| 409 | Inventory/payment-state conflict (`seat_unavailable`, `room_unavailable`, `booking_not_payable`, `booking_expired`) |
| 429 | OTP rate limit (`rate_limited`) |
| 503 | Webhook secret not configured in production |

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `BUUPASS_DB_PATH` | `./data/buupass.db` | SQLite file location (`:memory:` for tests) |
| `OTP_SECRET` | dev fallback | HMAC secret for OTP hashes — set in production |
| `SESSION_TTL_DAYS` | `30` | Bearer session lifetime |
| `PAYMENT_WEBHOOK_SECRET` | unset (sandbox) | Shared secret required on `x-buupass-signature` for payment callbacks |

The database is created, migrated (`PRAGMA user_version`) and seeded on the
first request. The file is gitignored.

## Seed inventory

- 23 Kenyan, Ugandan, Tanzanian, Rwandan, UAE and South African cities
- 7 bus operators, 25 directed routes, 3 departures per route
- 12 hotels with 2–3 room types each (total room counts included)

Schedules are recurring (`schedules.depart_time`), so trips are computed for
any requested date rather than stored per day.

---

## Catalog

### `GET /health`

```json
{ "status": "ok", "service": "buupass-api", "version": "v1", "database": "sqlite", "time": "..." }
```

### `GET /bus/cities?q=mom&limit=20`

Typeahead for origin/destination fields. Matches city name, county or country.

### `GET /bus/routes?origin=Nairobi&destination=Mombasa`

Both filters optional. Returns directed routes with city objects, distance,
duration and the lowest scheduled fare.

### `GET /bus/operators?q=coach`

Operator list (`id`, `slug`, `name`, `rating`), optional name filter.

### `GET /bus/trips?from=Nairobi&to=Mombasa&date=2026-11-25&passengers=2`

Searches schedules for one travel date, cheapest-compatible seat count.
`seatsAvailable` already subtracts paid and held seats. Trips that cannot seat
`passengers` are omitted. Unknown cities return an empty list with `from`/`to`
set to `null`.

```json
{
  "from": { "id": "nairobi", "name": "Nairobi", "county": "Nairobi County", "country": "Kenya" },
  "to": { "id": "mombasa", "name": "Mombasa", "county": "Mombasa County", "country": "Kenya" },
  "travelDate": "2026-11-25",
  "passengers": 2,
  "trips": [
    {
      "scheduleId": "sch_nairobi_mombasa_1",
      "operator": { "id": "modern-coast", "name": "Modern Coast", "rating": 4.6 },
      "route": { "id": "rt_nairobi_mombasa", "from": { "id": "nairobi", "name": "Nairobi" }, "to": { "id": "mombasa", "name": "Mombasa" }, "distanceKm": 485 },
      "travelDate": "2026-11-25",
      "departureAt": "2026-11-25T03:30:00.000Z",
      "arrivalAt": "2026-11-25T11:30:00.000Z",
      "durationMin": 480,
      "priceCents": 150000,
      "currency": "KES",
      "busClass": "Executive",
      "amenities": ["wifi", "usb", "ac", "reclining_seats"],
      "totalSeats": 44,
      "seatsAvailable": 44
    }
  ]
}
```

### `GET /bus/trips/{scheduleId}?date=2026-11-25`

Trip detail plus `bookedSeats: [1, 5, 12]` for the seat map.

### `GET /hotels?destination=Mombasa&checkIn=2026-11-30&checkOut=2026-12-02&rooms=1&adults=2&children=0`

`destination` matches city, hotel name or slug. Dates are optional; when
present, hotels with no room type that fits the party and has enough remaining
rooms are excluded. `lowestStayTotalCents` is the cheapest qualifying stay.

```json
{
  "destination": "Mombasa",
  "stay": { "checkIn": "2026-11-30", "checkOut": "2026-12-02", "nights": 2 },
  "guests": { "rooms": 1, "adults": 2, "children": 0 },
  "hotels": [
    {
      "id": "htl_mombasa_beachfront_resort",
      "slug": "mombasa-beachfront-resort",
      "name": "Mombasa Beachfront Resort",
      "starRating": 5,
      "guestRating": 4.8,
      "reviewCount": 2041,
      "image": "/hotels/mombasa.jpg",
      "city": { "id": "mombasa", "name": "Mombasa", "county": "Mombasa County", "country": "Kenya" },
      "fromPricePerNightCents": 1450000,
      "currency": "KES",
      "availableRoomTypes": 3,
      "nights": 2,
      "lowestStayTotalCents": 2900000
    }
  ]
}
```

### `GET /hotels/{slug}?checkIn=...&checkOut=...&rooms=1&adults=2&children=0`

Hotel detail with room types, each with `availableRooms`, `fitsGuests`,
`bookable` and `stayTotalCents`.

---

## Authentication (OTP)

Sign-in mirrors the "Manage my account" modal: identify with a phone number or
email, receive a 6-digit code, exchange it for a bearer token. Users are created
on first code request. Phone numbers are normalised to E.164 (`0712…` →
`+254712…`).

### `POST /auth/otp/request`

```json
{ "identifier": "0712345678" }
```

```json
{
  "challengeId": "…",
  "channel": "sms",
  "sentTo": "+2547***678",
  "expiresAt": "2026-11-20T11:40:00.000Z",
  "devCode": "123456"
}
```

`devCode` is returned **only outside production**; the code is also logged to
the server console. In production, plug an SMS/email provider into
`requestOtp` in `src/server/auth.ts`. Codes expire after 10 minutes, allow 5
attempts, and requesting a new code invalidates previous ones. Max 5 requests
per identifier per 15 minutes.

### `POST /auth/otp/verify`

```json
{ "challengeId": "…", "code": "123456" }
```

Returns `{ tokenType: "Bearer", token, expiresAt, user }`.

Send the token on every authenticated request:

```
Authorization: Bearer bps_<token>
```

### `GET /auth/me` · `PATCH /auth/me` · `POST /auth/logout`

`PATCH` accepts `{ "name": "...", "email": "..." }`; email must be unique.
Logout revokes the current bearer token and returns `204`.

---

## Bookings

All booking endpoints require a bearer token. A booking is created `pending`
with an inventory hold, then becomes `confirmed` when payment succeeds.

| Product | Hold | Inventory |
| --- | --- | --- |
| Bus | 15 minutes | Unique seat per schedule + travel date |
| Hotel | 20 minutes | Room count across overlapping stays |

Expired holds are released lazily on availability, booking, and payment
requests; seats are deleted so they can be resold.

### `POST /bookings/bus`

```json
{
  "scheduleId": "sch_nairobi_mombasa_1",
  "travelDate": "2026-11-25",
  "seats": [
    { "seatNumber": 3, "passengerName": "Jane Doe", "passengerPhone": "0722000111" }
  ],
  "contact": { "name": "Jane Doe", "phone": "0722000111", "email": "jane@example.com" },
  "notes": "Window seats please"
}
```

- 1–6 seats, each seat number within the bus and selected once
- Fare is taken from the schedule; total = fare × seats
- A taken seat returns `409 seat_unavailable` with the conflicting seat numbers

### `POST /bookings/hotel`

```json
{
  "roomTypeId": "rm_mombasa_beachfront_resort_1",
  "checkIn": "2026-11-30",
  "checkOut": "2026-12-02",
  "rooms": 1,
  "adults": 2,
  "children": 0,
  "contact": { "name": "Jane Doe", "phone": "0722000111" },
  "notes": "Late check-in"
}
```

Dates must be 1–30 nights starting today or later. Guest counts must fit the
room's per-room capacities. Insufficient inventory returns
`409 room_unavailable` with `roomsAvailable`.

### `GET /bookings?status=pending|confirmed|cancelled|expired`

Returns up to 100 bookings for the caller, newest first, each with full
product details and payment history.

### `GET /bookings/{reference}`

`reference` looks like `BP-1A2B3C4D5E`. Only the owner can read it; other users
get `404`.

### `POST /bookings/{reference}/cancel`

Cancels a `pending` or `confirmed` booking, frees bus seats, and refunds any
succeeded payment (simulated). Cancelling an already-cancelled booking is
idempotent; expired bookings return `409 booking_expired`.

---

## Payments (sandbox)

Providers: `mpesa`, `airtel`, `card`. Nothing is sent to a real provider — a
`providerRef` is generated and the payment stays `pending` until a callback
(or the dev-only simulate endpoint) finalises it. Swap in real provider calls
inside `src/server/services/payments.ts` when integrating.

### `POST /payments`

```json
{ "bookingReference": "BP-1A2B3C4D5E", "provider": "mpesa", "phone": "0722000111" }
```

`phone` is required for mobile money (defaults to the booking contact phone)
and optional for cards.

```json
{
  "payment": {
    "id": "…",
    "bookingReference": "BP-1A2B3C4D5E",
    "provider": "mpesa",
    "status": "pending",
    "amountCents": 300000,
    "currency": "KES",
    "phone": "+254722000111",
    "providerRef": "SIM-MPESA-AA6A5197",
    "failureReason": null,
    "createdAt": "…",
    "completedAt": null
  },
  "instructions": "A M-PESA payment request was sent to +254722000111. …"
}
```

Starting a new payment fails any previous pending attempt for the booking.

### `GET /payments/{id}`

Current payment state (owner only).

### `POST /payments/{id}/simulate`

Development only (returns 404 in production). Completes the sandbox payment:

```json
{ "status": "succeeded", "reason": "optional failure reason" }
```

### `POST /payments/callback`

Provider webhook. Requires `x-buupass-signature: <PAYMENT_WEBHOOK_SECRET>`
when the secret is set; in production a missing secret returns `503`.

```json
{ "paymentId": "…", "status": "succeeded", "providerRef": "MPESA-XYZ-1", "reason": null }
```

`status: "succeeded"` confirms the booking and fails any other pending payment
for it. `status: "failed"` records the failure and leaves the booking pending
until its hold expires. Callbacks are idempotent: finalising a non-pending
payment returns its current state.

### Lifecycle

```
booking: pending ──payment succeeded──▶ confirmed
            │                              │
            ├── hold expires ──▶ expired   └── cancel ──▶ cancelled (refund)
            └── cancel ────────▶ cancelled
payment: pending ──▶ succeeded / failed
          succeeded ──booking cancelled──▶ refunded
```

---

## Data model

| Table | Notes |
| --- | --- |
| `users`, `sessions`, `otp_challenges` | Accounts, hashed bearer tokens, hashed OTP codes |
| `cities`, `operators`, `routes`, `schedules` | Bus catalog; schedules recur daily |
| `hotels`, `room_types` | Hotel catalog and per-night rates |
| `bookings` | Shared booking header for bus/hotel with status and hold expiry |
| `booking_seats` | One row per passenger seat; unique per schedule + date + seat |
| `booking_rooms` | Room stay; overlap queries derive availability |
| `payments` | Sandbox payment attempts linked to a booking |

Schema creation/seed: `src/server/db.ts` and `src/server/seed.ts`.

## Local verification

```bash
npm run dev
curl http://localhost:3000/api/v1/health
curl "http://localhost:3000/api/v1/bus/trips?from=Nairobi&to=Mombasa&date=2026-11-25"
npx tsc --noEmit
npx eslint src/server src/app/api
```

## Frontend integration

- `src/lib/api.ts` — shared client with `authApi`, `busApi`, `hotelApi`,
  `bookingApi` and `paymentApi`; `ApiError` carries status, code and details.
- `src/components/AuthProvider.tsx` — global session context; the Manage Account
  modal performs the OTP request/verify flow and lists recent bookings.
- `/buses/search` → `/buses/book/{scheduleId}` — live seat map, passenger
  details, booking creation → `/bookings/{reference}`.
- `/hotels/home` — live destination typeahead (`/bus/cities`) and hotel search
  results; room selection and booking happen on `/hotels/{slug}`.
- `/bookings/{reference}` — booking summary, provider selection, sandbox
  payment simulation, cancellation and payment history.
- `/admin` — live stats, recent bookings, route performance and product mix;
  `/admin/bookings` and `/admin/customers` read the same services.
- Server components (bus search results, admin lists) call the service layer
  directly; client screens call the HTTP API.

## Not included yet

- Real M-PESA/Airtel/card provider adapters and reconciliation
- Real SMS/email OTP delivery
- Flights, trains and tours products
- Admin/operator inventory management
