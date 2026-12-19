# Environment variables

Set these in Vercel under **Project → Settings → Environment Variables**. For local work, copy `.env.example`
to `.env.local` (or run `vercel env pull .env.local`). Never commit real values.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon pooled connection string. Created by the Vercel Neon integration. |
| `DATABASE_URL_UNPOOLED` | yes (build) | Neon direct connection string, used by migrations/seed during the build. |
| `ADMIN_EMAIL` | yes in production | Administrator login email. Must not be the old built-in default. |
| `ADMIN_PASSWORD` | yes in production | Administrator password. Use a long, unique value. |
| `NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER` | recommended | WhatsApp number customers message to pay (digits with country code). |
| `NEXT_PUBLIC_SITE_URL` | optional | Public site URL for absolute links. |
| `DATABASE_POOL_MAX` | optional | Max database connections per serverless instance (default 5). |

Customers cannot register or change their email to the `ADMIN_EMAIL` address.
