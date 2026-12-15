# BuuPass — Environment Variables

This document lists all environment variables used by the BuuPass application,
their purpose, whether they are required, and their default values.

## Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `BUUPASS_DB_PATH` | No | `./data/buupass.db` | Path to the SQLite database file. In production, set to a persistent volume path. |
| `OTP_SECRET` | Yes (prod) | `buupass-development-otp-secret` | Secret key used to hash OTP codes. Must be set to a secure, random value in production. |
| `SESSION_TTL_DAYS` | No | `30` | Bearer session TTL in days. |
| `ADMIN_EMAIL` | Yes (prod) | `marcellomaria10733@gmail.com` | Administrator email. Must be set to a real admin email in production. |
| `ADMIN_PASSWORD` | Yes (prod) | `ChangeMe123!` | Administrator password. Must be set to a strong password in production. |
| `NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER` | No | (none) | WhatsApp number customers message to complete payments. Used in checkout UI. |
| `NODE_ENV` | No | `development` | Node environment: `development`, `production`, or `test`. |
| `INTERNAL_API_URL` | No | `http://localhost:3000` | Internal API base URL for server components to call the app's own API. |
| `NEXT_PUBLIC_SITE_URL` | No | (none) | Public site URL. Used for generating absolute URLs. |
| `NEXT_PUBLIC_APP_URL` | No | (none) | Alias for `NEXT_PUBLIC_SITE_URL`. |
| `PORT` | No | `3000` | Port for the dev server. |

## Production Requirements

In production (`NODE_ENV=production`), the following must be set to non-default values:

- `OTP_SECRET` — must not be `buupass-development-otp-secret`
- `ADMIN_EMAIL` — must not be `marcellomaria10733@gmail.com`
- `ADMIN_PASSWORD` — must not be `ChangeMe123!`

The `validateAuthConfig()` function in `src/server/auth.ts` enforces these at runtime when `otpSecret()` or `loginAdmin()` is called.

## .env File

A `.env.example` file is provided in the project root. Copy it to `.env` and fill in your values:

```bash
cp .env.example .env
```

Never commit `.env` to version control. It is listed in `.gitignore`.

## Variable Prefixes

- `BUUPASS_*` — BuuPass-specific configuration (database path).
- `NEXT_PUBLIC_*` — Exposed to the browser (payment WhatsApp number, site URL).
- No prefix — Node.js/Next.js internal configuration (NODE_ENV, PORT).
