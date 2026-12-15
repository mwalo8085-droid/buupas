# BuuPass — Deployment Guide

This document describes how to deploy the BuuPass application to production.

## 1. Supported Deployment Architecture

BuuPass is a Next.js 16 application with a SQLite database. For production:

| Component | Recommendation |
|-----------|---------------|
| Application hosting | Vercel (Next.js-optimized) or any Node.js host |
| Database | Managed PostgreSQL (SQLite is file-based and unsuitable for serverless/multi-instance) |
| Redis | Optional, if caching/session store is needed |
| Asset storage | Azure Blob Storage (configured via `images.remotePatterns`) or S3 |
| Payments | External provider (currently WhatsApp-based stub; integrate M-Pesa/Airtel/card provider) |
| DNS / SSL | Managed by your DNS/CDN provider (Vercel handles this automatically) |

## 2. Prerequisites

- Node.js 20+
- npm
- A production database (PostgreSQL recommended — see `docs/DATABASE_DEPLOYMENT.md`)
- Environment variables configured (see `.env.example` and `docs/ENVIRONMENT_VARIABLES.md`)

## 3. Build and Start Commands

```bash
# Install dependencies
npm install

# Type-check
npx tsc --noEmit

# Lint
npm run lint

# Run tests
npm test

# Production build
npm run build

# Production start
npm run start
```

## 4. Vercel Deployment

If deploying to Vercel:

1. Connect your GitHub repository to Vercel.
2. Configure the build command: `npm run build`
3. Configure the output directory: `.next` (Next.js default)
4. Add environment variables in the Vercel dashboard (see `.env.example`).
5. Deploy on push to `main`.

Vercel automatically handles HTTPS, CDN, and caching.

## 5. Database Migration Procedure

Database migrations run automatically on first application startup via `src/server/db.ts`. The migration system:

- Creates all base tables if they don't exist.
- Runs versioned migrations (up to version 10).
- Seeds initial data (cities, operators, routes, schedules, etc.) using `INSERT OR IGNORE`.

**Important:** The migration runs on the first `getDb()` call. In a serverless environment, each function invocation may trigger this. Ensure your database supports concurrent access.

For PostgreSQL production deployment, see `docs/DATABASE_DEPLOYMENT.md`.

## 6. Health Check

The `/api/v1/health` endpoint returns database connectivity status:

```bash
curl https://your-domain.com/api/v1/health
```

Expected response:
```json
{
  "status": "ok",
  "service": "buupass-api",
  "version": "v1",
  "database": "sqlite",
  "time": "2026-12-15T..."
}
```

## 7. Environment Variables

All environment variables are documented in `.env.example` and `docs/ENVIRONMENT_VARIABLES.md`. Set these in your hosting provider's dashboard. Never commit `.env` to version control.

## 8. Rollback

See `docs/ROLLBACK_PROCEDURE.md` for rollback instructions.

## 9. Security

- All production environment variables must be set before first deploy.
- `validateAuthConfig()` in `src/server/auth.ts` throws in production if `OTP_SECRET`, `ADMIN_EMAIL`, or `ADMIN_PASSWORD` use default values.
- Do not deploy with development defaults in production.
