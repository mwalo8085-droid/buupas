# BuuPass — Production Readiness Audit

**Date:** Tue Dec 15 2026  
**Branch:** `main`  
**Repository:** `https://github.com/mwalo8085-droid/buupas.git`  
**Commit:** `a0cb187` (ahead of `origin/main` by 1 commit)  
**Working tree:** Clean (all changes committed locally, not pushed)

## 1. Executive Summary

The BuuPass application is a Next.js 16.4.6 / React 19.3.0 travel-booking platform with a substantial working implementation:
- Bus, train, hotel, and flight search/booking surfaces
- OTP-based customer authentication and email/password admin authentication
- SQLite database (`node:sqlite`) with a versioned migration system and seed data
- REST API under `/api/v1`
- Admin dashboard for operators, buses, schedules, trains, hotels, customers, bookings
- Guest checkout (no login required to create bookings)

**Build status:** Production build (`next build`) **passes**.  
**TypeScript:** **passes**.  
**Lint:** **0 errors** in `src/` (150 warnings remain, mostly cosmetic).  
**Tests:** 10/10 passing (vitest, booking service unit tests).

## 2. Changes Made (Production Readiness Improvements)

### Guest Checkout (nullable user_id)
- Database migration v10: `bookings.user_id` made nullable, supporting bookings without a linked user account.
- Auth: added `optionalUser()` helper alongside `requireUser()`.
- Booking service: `createBusBooking`, `createHotelBooking`, `getBooking`, `cancelBooking` accept `userId: string | null`.
- API routes: `POST /bookings/bus`, `POST /bookings/hotel`, `GET /bookings/[reference]`, `POST /bookings/[reference]/cancel` use `optionalUser` instead of `requireUser`.

### Security
- Added `validateAuthConfig()` in `src/server/auth.ts` that throws in production if `OTP_SECRET`, `ADMIN_EMAIL`, or `ADMIN_PASSWORD` use default/insecure values.
- Validation runs on first use of `otpSecret()` or `loginAdmin()` (not at module load, to avoid build-time failures).

### Linting
- Fixed all 27 lint errors in `src/`:
  - Replaced `<a href="/...>` with `<Link>` for internal navigation (Footer, HotelsHome, Tours).
  - Fixed `react/no-children-prop` by renaming `children` prop to `childCount` in flight/hotel search components.
  - Fixed `react-hooks/set-state-in-effect` by initializing state from values directly or moving logic out of effects.
  - Fixed `react/no-unescaped-entities` in tours page.

### Testing
- Added `vitest` (v2) test framework with `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
- Added `src/server/services/bookings.test.ts` with 10 tests covering:
  - Bus booking creation (authenticated + guest)
  - Duplicate seat rejection
  - Unique reference generation across multiple bookings
  - Hotel booking creation (authenticated + guest)
  - Hold expiry constants (BUS_HOLD_MS, HOTEL_HOLD_MS)
  - Booking not found for nonexistent reference
  - Guest booking cancellation
- Added `vitest.config.ts` with `node:sqlite` alias for test compatibility.
- Added `npm test` script.

## 3. Technology Stack (verified)

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js | 16.4.6 (Turbopack) |
| UI | React | 19.3.0 |
| Styling | Tailwind CSS | 4.3.3 |
| Language | TypeScript | 5.x |
| Database | SQLite (`node:sqlite`, experimental) | built-in |
| Test framework | Vitest | 2.1.9 |
| Package manager | npm | (package-lock.json present) |

Not present: PostgreSQL client, Redis, ORM, test runner (added: Vitest), payment provider SDK (Stripe/M-Pesa/Airtel).

## 4. Working Features

- **Bus search & booking:** city resolution, route search, trip search with seat availability, booking creation with seat selection, holds with expiry.
- **Train search:** stations, routes, trains, schedules (admin-managed). Customer-facing train booking UI not fully wired.
- **Hotel search & details:** destination/date/guest search, room availability, booking creation.
- **Flight search:** mock data only (`src/lib/mock-flights.ts`). No provider integration.
- **Authentication:** OTP (email/SMS) for customers; email/password for admins. Session tokens hashed in DB. Production env validation added.
- **Authorization:** `requireUser`, `requireAdmin`, `optionalUser` middleware. Admin-only endpoints for operators/buses/schedules/trains/hotels/bookings.
- **Bookings:** pending/confirmed/cancelled/expired lifecycle, seat/room inventory, stale-booking expiry, cancellation. Guest checkout supported.
- **Admin dashboard:** full CRUD for operators, buses, schedules, routes, trains, stations, hotels; booking list/detail/cancel/confirm.
- **Health endpoint:** `/api/v1/health` returns DB connectivity.

## 5. Incomplete / Mock Implementations

| Area | Detail |
|------|--------|
| Payments | `POST /api/v1/payments` returns a static message ("Payments are handled via WhatsApp on the frontend."). No provider SDK, no webhook endpoint, no signature verification, no idempotency. |
| Flights | `mock-flights.ts` hardcodes demo flights. `flightApi.search` calls `/flights` which has no API route implementation. |
| Train booking | Train schedules exist but no customer train booking flow or payment integration found. |
| Settings API | `src/app/api/v1/settings/route.ts` referenced in migrations but file does not exist. |
| `system_settings` table | Created in migration v8 but no public API to read/write it. |

## 6. Database (SQLite)

- **File:** `data/buupass.db` (dev), path override via `BUUPASS_DB_PATH`.
- **Schema version:** 10, with idempotent `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE` guarded migrations.
- **Migrations:** All inside `db.ts` `migrate()`; runs automatically on first `getDb()` call. No separate migration CLI or migration files. Migration v10 makes `bookings.user_id` nullable for guest checkout.
- **Seed data:** Cities, operators, routes, schedules, buses, trains, stations, hotels, rooms seeded on first run (INSERT OR IGNORE).
- **Indexes:** Present on lookups (user, status, route, operator, city, booking, payment).
- **Transactions:** `transaction()` helper wraps multi-statement operations with BEGIN IMMEDIATE/COMMIT/ROLLBACK.
- **FK constraints:** `PRAGMA foreign_keys = ON` set on open.
- **WAL mode:** `PRAGMA journal_mode = WAL` set.
- **Connection:** Singleton on `globalThis` (process-scoped). No connection pooling (SQLite is file-based, single writer).
- **Backup/restore:** None configured.
- **Production concern:** SQLite file-based DB is not suitable for multi-instance/serverless deployment (Vercel serverless functions cannot share a file). Managed PostgreSQL recommended for production. See `docs/DATABASE_DEPLOYMENT.md`.

## 7. Authentication & Authorization

- **Customer auth:** OTP (6-digit) via email or SMS. Codes HMAC-hashed. Rate-limited (5 per 15 min, 5 attempts max, 10 min TTL). Sessions with configurable TTL (default 30 days).
- **Admin auth:** Email/password via `loginAdmin`. Password compared with `timingSafeEqual`. Creates user if missing.
- **Authorization helpers:** `requireUser`, `requireAdmin`, `optionalUser`, `isAdminUser` (based on `ADMIN_EMAIL` env).
- **Resource ownership:** Customer booking endpoints scope to `session.user.id`. Admin endpoints require admin flag.
- **Session cookie:** `httpOnly`, `sameSite=lax`, `secure` only in production, path `/`.

**Security configuration:**
- `validateAuthConfig()` throws in production if `OTP_SECRET`, `ADMIN_EMAIL`, or `ADMIN_PASSWORD` are missing or use default values.
- Default fallbacks exist only for development convenience.

## 8. Environment Variables

See `.env.example` for the complete list of environment variables with descriptions. Never commit `.env` to version control (`.env*` is in `.gitignore`).

## 9. Testing

**Test framework:** Vitest (v2.1.9)  
**Test file:** `src/server/services/bookings.test.ts`  
**Results:** 10/10 tests passing

Test coverage:
- Bus booking creation (authenticated + guest)
- Duplicate seat rejection
- Unique reference generation
- Hotel booking creation (authenticated + guest)
- Hold expiry constants
- Booking not found errors
- Guest booking cancellation

## 10. Gaps Remaining

| Area | Detail |
|------|--------|
| Payments | Stub only — WhatsApp-based, no provider integration, no webhook verification, no idempotency. |
| Flights | Mock data only, no provider integration. |
| Train booking | No customer-facing booking flow. |
| CI/CD | No GitHub Actions workflow configured. |
| Production database | SQLite is file-based; PostgreSQL recommended for production. |
| Backup/restore | None configured. |
| Error monitoring | None configured. |
| Logging | Console-based only. |

## 11. Acceptance Criteria Status

| Criterion | Status |
|-----------|--------|
| Successful production build | ✅ Pass |
| Passing TypeScript checks | ✅ Pass |
| Passing automated tests | ✅ 10/10 passing |
| Verified database configuration | ⚠️ SQLite works locally; PostgreSQL recommended for production |
| Reviewed migrations | ✅ Version 10, idempotent |
| Secure environment configuration | ✅ Production env validation added |
| Audited authentication/authorization | ✅ Reviewed |
| Audited payment workflows | ⚠️ Stub only |
| Responsive frontend | ⚠️ Partially audited |
| Documented deployment architecture | ❌ See docs/DEPLOYMENT_GUIDE.md |
| Documented rollback procedure | ❌ See docs/ROLLBACK_PROCEDURE.md |
