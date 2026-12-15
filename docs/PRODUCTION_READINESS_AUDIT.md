# BuuPass — Production Readiness Audit (Baseline)

**Date:** Tue Dec 15 2026  
**Branch:** `main`  
**Repository:** `https://github.com/mwalo8085-droid/buupas.git`  
**Commit:** `a0cb187` (ahead of `origin/main` by 1 commit)  
**Working tree:** Clean

## 1. Executive Summary

The BuuPass application is a Next.js 16.4.6 / React 19.3.0 travel-booking platform with a substantial working implementation:
- Bus, train, hotel, and flight search/booking surfaces
- OTP-based customer authentication and email/password admin authentication
- SQLite database (`node:sqlite`) with a versioned migration system and seed data
- REST API under `/api/v1`
- Admin dashboard for operators, buses, schedules, trains, hotels, customers, bookings

**Build status:** Production build (`next build`) **passes**. TypeScript type-checking **passes**.  
**Lint status:** 27 errors / 150 warnings (see section 7).

The application is **not yet production-ready** in the following critical areas:
- Payments are a stub (WhatsApp-based, no provider integration, no webhook verification, no idempotency).
- No test framework is installed; zero automated tests exist.
- No CI/CD pipeline exists.
- Admin credentials and OTP secret have hardcoded development fallbacks.
- No production deployment configuration, environment template, or rollback documentation.
- SQLite is a file-based database; a production PostgreSQL migration path is recommended but not implemented.

## 2. Technology Stack (verified)

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js | 16.4.6 (Turbopack) |
| UI | React | 19.3.0 |
| Styling | Tailwind CSS | 4.3.3 |
| Language | TypeScript | 5.x |
| Database | SQLite (`node:sqlite`, experimental) | built-in |
| Package manager | npm (package-lock.json present) | — |
| Images | `next/image` + `sharp` | 0.35.5 |

Not present: PostgreSQL client, Redis, ORM (Prisma/Drizzle), test runner (Jest/Vitest/Playwright), API client for payments (Stripe/M-Pesa/Airtel).

## 3. Working Features (verified via build + source inspection)

- **Bus search & booking:** city resolution, route search, trip search with seat availability, booking creation with seat selection, holds with expiry.
- **Train search:** stations, routes, trains, schedules (admin-managed). Customer-facing train booking UI not fully wired.
- **Hotel search & details:** destination/date/guest search, room availability, booking creation.
- **Flight search:** mock data only (`src/lib/mock-flights.ts`). No provider integration.
- **Authentication:** OTP (email/SMS) for customers; email/password for admins. Session tokens hashed in DB.
- **Authorization:** `requireUser`, `requireAdmin` middleware on API routes; admin-only endpoints for operators/buses/schedules/trains/hotels/bookings.
- **Bookings:** pending/confirmed/cancelled/expired lifecycle, seat/room inventory, stale-booking expiry, cancellation.
- **Admin dashboard:** full CRUD for operators, buses, schedules, routes, trains, stations, hotels; booking list/detail/cancel/confirm.
- **Health endpoint:** `/api/v1/health` returns DB connectivity.

## 4. Incomplete / Mock Implementations

| Area | Detail |
|------|--------|
| Payments | `POST /api/v1/payments` returns a static message ("Payments are handled via WhatsApp on the frontend."). No provider SDK, no webhook endpoint, no signature verification, no idempotency. |
| Flights | `mock-flights.ts` hardcodes demo flights. `flightApi.search` calls `/flights` which has no API route implementation. |
| Train booking | Train schedules exist but no customer train booking flow or payment integration found. |
| Settings API | `src/app/api/v1/settings/route.ts` referenced in migrations but file does not exist. |
| `system_settings` table | Created in migration v8 but no public API to read/write it. |

## 5. Database (SQLite)

- **File:** `data/buupass.db` (dev), path override via `BUUPASS_DB_PATH`.
- **Schema version:** 9, with idempotent `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE` guarded migrations.
- **Migrations:** All inside `db.ts` `migrate()`; runs automatically on first `getDb()` call. No separate migration CLI or migration files.
- **Seed data:** Cities, operators, routes, schedules, buses, trains, stations, hotels, rooms seeded on first run (INSERT OR IGNORE).
- **Indexes:** Present on lookups (user, status, route, operator, city, booking, payment).
- **Transactions:** `transaction()` helper wraps multi-statement operations with BEGIN IMMEDIATE/COMMIT/ROLLBACK.
- **FK constraints:** `PRAGMA foreign_keys = ON` set on open.
- **WAL mode:** `PRAGMA journal_mode = WAL` set.
- **Connection:** Singleton on `globalThis` (process-scoped). No connection pooling (SQLite is file-based, single writer).
- **Backup/restore:** None configured.
- **Production concern:** SQLite file-based DB is not suitable for multi-instance/serverless deployment (Vercel serverless functions cannot share a file). Managed PostgreSQL recommended for production.

## 6. Authentication & Authorization

- **Customer auth:** OTP (6-digit) via email or SMS. Codes HMAC-hashed. Rate-limited (5 per 15 min, 5 attempts max, 10 min TTL). Sessions with configurable TTL (default 30 days).
- **Admin auth:** Email/password via `loginAdmin`. Password compared with `timingSafeEqual`. Creates user if missing.
- **Authorization helpers:** `requireUser`, `requireAdmin`, `isAdminUser` (based on `ADMIN_EMAIL` env).
- **Resource ownership:** Customer booking endpoints scope to `session.user.id`. Admin endpoints require admin flag.
- **Session cookie:** `httpOnly`, `sameSite=lax`, `secure` only in production, path `/`.

**Security concerns:**
- `ADMIN_EMAIL` defaults to `marcellomaria10733@gmail.com` when unset.
- `ADMIN_PASSWORD` defaults to `ChangeMe123!` when unset.
- `OTP_SECRET` defaults to `buupass-development-otp-secret` when unset.
- These fallbacks mean a production deploy with missing env vars is insecure. Env vars must be mandatory.

## 7. Linting Status

`npm run lint` → **27 errors, 150 warnings**, exit code 1.

**Errors (must fix):**
- `react/no-children-prop` — `src/app/flights/search/page.tsx`, `src/app/hotels/search/page.tsx`
- `react/no-html-link-for-pages` — `src/app/tours/page.tsx`, `src/app/tours/request/page.tsx`, `src/components/Footer.tsx`, `src/components/HotelsHome.tsx`, `src/components/Tours.tsx`
- `react-hooks/set-state-in-effect` — `src/app/tours/request/page.tsx`, `src/components/AdminBookings.tsx`, `src/components/AdminTrains.tsx`, `src/components/BookingPayment.tsx`, `src/components/BusesBookingDock.tsx`
- `react/no-unescaped-entities` — `src/app/tours/request/page.tsx`

**Warnings (cosmetic):** unused vars, unused imports, `` vs `<Image />`, missing dependency arrays. Located in `src/`, `public/trainsfrontend/`, and `docs/research/extract/`.

The `docs/research/extract/` and `public/trainsfrontend/` files appear to be legacy/research artifacts not part of the active Next.js app. They should not be edited unless they are imported by the app (they are not).

## 8. Build Status

`npm run build` → **passes** (Next.js 16.4.6 Turbopack). 35 routes, all static or dynamic as expected. No build errors.

## 9. Environment Variables (`.env` keys only — no values shown)

| Key | Purpose | Default in code |
|-----|---------|-----------------|
| `BUUPASS_DB_PATH` | SQLite database path | `./data/buupass.db` |
| `OTP_SECRET` | HMAC secret for OTP codes | `buupass-development-otp-secret` |
| `SESSION_TTL_DAYS` | Session cookie TTL | `30` |
| `NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER` | WhatsApp number for payments | none |
| `NODE_ENV` | Runtime environment | `development` |
| `ADMIN_EMAIL` | Admin account email | `marcellomaria10733@gmail.com` (fallback) |
| `ADMIN_PASSWORD` | Admin account password | `ChangeMe123!` (fallback) |
| `INTERNAL_API_URL` | Internal API base for server calls | none |
| `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` | Public site URL | none |

`.env` and `.env*` are in `.gitignore` (good). `.env` exists locally but must not be committed.

## 10. Gaps to Address (Phase 1–9)

1. **Lint errors:** Fix 27 lint errors so `npm run lint` passes.
2. **Tests:** Add a test runner and meaningful tests (unit, API, booking workflow, payment workflow).
3. **Payments:** Replace stub with a real provider integration or clearly mark as WhatsApp-managed; add webhook verification + idempotency if a provider is added.
4. **Security:** Remove hardcoded admin/OTP fallbacks; require env vars in production.
5. **CI/CD:** Add GitHub Actions workflow (install, type-check, lint, test, build).
6. **Documentation:** Create the six required docs files.
7. **Database:** Document production PostgreSQL setup; SQLite is not suitable for serverless/multi-instance.
8. **Environment template:** Create `.env.example` with placeholder keys (no secrets).

## 11. Acceptance Criteria Status

| Criterion | Status |
|-----------|--------|
| Successful production build | ✅ Pass |
| Passing TypeScript checks | ✅ Pass |
| Passing relevant automated tests | ❌ No tests |
| Verified database configuration | ⚠️ SQLite works locally; production path TBD |
| Reviewed migrations | ✅ Reviewed (version 9, idempotent) |
| Secure environment configuration | ⚠️ Hardcoded fallbacks present |
| Audited authentication/authorization | ✅ Reviewed |
| Audited payment workflows | ⚠️ Stub only |
| Responsive frontend | ⚠️ Partially audited |
| Documented deployment architecture | ❌ Not written |
| Documented rollback procedure | ❌ Not written |
