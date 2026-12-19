# Deployment guide (Vercel + Neon)

## One-time setup

1. Push the repository to GitHub and import it in Vercel (framework: Next.js; the build command is picked up
   from the `vercel-build` script automatically).
2. In the Vercel project open **Storage → Create Database → Neon** and connect it to the project for
   Production, Preview and Development. This creates `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and related variables.
3. Under **Settings → Environment Variables** add `ADMIN_EMAIL` and `ADMIN_PASSWORD`
   (and optionally `NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER`, `NEXT_PUBLIC_SITE_URL`). See `ENVIRONMENT_VARIABLES.md`.
4. Deploy. The build creates the tables and loads the reference data automatically (see `DATABASE_DEPLOYMENT.md`).

## Checking a deployment

- `GET /api/v1/health` returns `"status": "ok"` and `"database": "postgres"`.
- Search a route (for example Nairobi → Nakuru), book a seat, reload and confirm the booking is still there.
- Log in at `/admin-login`, edit a bus or schedule, redeploy, and confirm the change persisted.

## Local development

```bash
npm install
vercel env pull .env.local     # or copy .env.example and fill it in
npm run db:setup               # create tables + reference data in your Neon (dev) branch
npm run dev                    # http://localhost:3000
npm test                       # runs against in-memory Postgres, no setup needed
```

Use a separate Neon branch for development so experiments never touch production data.

## The `server/` folder

`server/` is a separate Express prototype with its own Postgres schema. The website does **not** use it and Vercel
does not deploy it. Run it with `npm run dev:all` only if you are working on it.

## Rollback

See `ROLLBACK_PROCEDURE.md`. Migrations are additive; roll the code back in Vercel and restore data with Neon's
point-in-time restore if needed.
