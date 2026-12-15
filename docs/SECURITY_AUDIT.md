# BuuPass — Security Audit

This document summarizes the security review of the BuuPass application.

## 1. Authentication

### Customer Authentication (OTP)
- **Method:** 6-digit OTP via email or SMS
- **Code storage:** HMAC-SHA256 hash of `challengeId:code` using `OTP_SECRET`
- **Rate limiting:** 5 codes per 15-minute window per identifier; 5 incorrect attempts max
- **Code TTL:** 10 minutes
- **Session TTL:** Configurable via `SESSION_TTL_DAYS` (default 30 days)
- **Code consumption:** Codes are marked consumed after successful verification
- **Challenge invalidation:** Previous unconsumed codes are invalidated when a new code is requested
- **Production:** `OTP_SECRET` must be set to a secure value (validated by `validateAuthConfig()`)

### Admin Authentication
- **Method:** Email/password
- **Password comparison:** `timingSafeEqual` to prevent timing attacks
- **Session:** Same session mechanism as customer auth
- **Admin identification:** Based on `ADMIN_EMAIL` environment variable
- **Production:** `ADMIN_EMAIL` and `ADMIN_PASSWORD` must be set to non-default values (validated by `validateAuthConfig()`)

### Session Management
- **Token:** `bps_<32 random bytes hex>` stored in database as SHA-256 hash
- **Cookie:** `buupass_session`, `httpOnly`, `sameSite=lax`, `secure` in production
- **Token lookup:** Bearer header or cookie
- **Session expiry:** Checked on each request; expired sessions are deleted
- **Last used tracking:** `last_used_at` updated on each authenticated request

## 2. Authorization

| Endpoint Type | Required Role | Enforcement |
|--------------|---------------|-------------|
| Customer bookings (GET/POST/CANCEL) | Authenticated user | `optionalUser` (guest allowed) or `requireUser` |
| Admin bookings (LIST/GET/CANCEL/CONFIRM) | Admin | `requireAdmin` |
| Admin operators/buses/schedules/routes/trains/hotels (CRUD) | Admin | `requireAdmin` |
| Public search (cities, trips, hotels) | None | No auth required |

- **Resource ownership:** Customer booking endpoints verify `booking.user_id === session.user.id` when authenticated.
- **Admin-only endpoints:** All admin API routes call `requireAdmin()` which checks `isAdminUser()`.
- **`isAdminUser()`:** Compares user email to `ADMIN_EMAIL` environment variable.

## 3. API Security

### Input Validation
- All API inputs validated using `src/server/validate.ts` helpers:
  - `requiredString`, `optionalString` — with min/max/pattern checks
  - `requiredNumber`, `optionalNumber` — with min/max/integer checks
  - `requiredEnum` — enum validation
  - `requiredArray` — array with min/max checks
  - `requiredObject`, `requiredEmail`, `requiredDate` — type-specific validation
  - `requiredCurrencyAmount` — positive integer in minor currency units

### SQL Injection Prevention
- All database queries use parameterized statements (prepared statements with `?` placeholders).
- No string concatenation of user input into SQL.

### XSS Prevention
- User input is not rendered without escaping in server-rendered content.
- Client components use React's automatic XSS protection.

### CSRF Protection
- Session cookie uses `sameSite=lax`.
- State-changing operations (booking creation, cancellation) require POST requests.
- No explicit CSRF tokens; relies on SameSite cookie and same-origin requests.

### Rate Limiting
- OTP requests: 5 per 15-minute window per identifier.
- OTP verification: 5 incorrect attempts max.
- No global rate limiting on other endpoints.

### Error Responses
- Standardized `ApiError` class with `status`, `code`, `message`, and optional `details`.
- Unhandled errors return 500 with generic message (no stack traces leaked).
- Validation errors include `field` details for client-side display.

### CORS
- No explicit CORS configuration. Same-origin requests only by default.

## 4. Secrets Management

| Secret | Environment Variable | Production Requirement |
|--------|---------------------|----------------------|
| OTP secret | `OTP_SECRET` | Must not be default |
| Admin email | `ADMIN_EMAIL` | Must not be default |
| Admin password | `ADMIN_PASSWORD` | Must not be default |
| Payment WhatsApp number | `NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER` | Must be set for payment flow |

- `.env` and `.env*` are in `.gitignore` — never committed.
- `.env.example` provided with placeholder values.
- `validateAuthConfig()` throws in production if secrets use defaults.

## 5. Payment Security

**Current state:** Payments are a stub (`POST /api/v1/payments` returns a static message). Payments are handled via WhatsApp — customers message a phone number with their booking reference.

**Security implications:**
- No webhook signature verification (no provider webhooks).
- No idempotency protection for payments.
- Payment amounts are not validated server-side against provider callbacks.
- Booking confirmation via admin (`confirmAdminBooking`) marks payment as succeeded without provider verification.

**For production:** Integrate a real payment provider (M-Pesa, Airtel Money, card) with webhook signature verification and idempotency keys.

## 6. Known Issues / Recommendations

| Issue | Severity | Recommendation |
|-------|----------|---------------|
| Payments are a stub | Critical | Integrate real payment provider with webhook verification |
| SQLite file-based DB | High | Migrate to managed PostgreSQL for multi-instance deployments |
| No rate limiting on general API endpoints | Medium | Add rate limiting for search and booking endpoints |
| No CSRF tokens | Medium | Consider adding CSRF protection for state-changing operations |
| No error monitoring | Low | Add error tracking (e.g., Sentry) |
| No request size limits | Low | Add request body size limits |
| Default credentials in code | Medium | Remove default fallbacks; require env vars |

## 7. Files

- `src/server/auth.ts` — Authentication, session management, `validateAuthConfig()`
- `src/server/validate.ts` — Input validation helpers
- `src/server/http.ts` — Standardized error responses
- `src/server/db.ts` — Database connection, schema, migrations
