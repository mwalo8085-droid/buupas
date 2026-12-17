# Database: PostgreSQL on Neon

BuuPass stores everything (bookings, users, sessions, buses, routes, schedules, hotels, trains) in **PostgreSQL**,
hosted on **Neon** and connected through Vercel. The earlier SQLite file database cannot work on Vercel because
serverless functions have no persistent disk.

## Connection strings

The Neon integration in Vercel creates these environment variables. Only two are used by the code:

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | The running website and API. Neon's **pooled** (pgbouncer) connection. |
| `DATABASE_URL_UNPOOLED` | Migrations and seeding (`npm run db:*`). Direct connection, needed for DDL and advisory locks. |

The other `PG*` / `POSTGRES_*` variables are duplicates for other tools and are ignored. If `DATABASE_URL_UNPOOLED`
is missing, the scripts fall back to `POSTGRES_URL_NON_POOLING`, then `DATABASE_URL`.

## Commands

```bash
npm run db:migrate   # apply pending schema migrations
npm run db:seed      # (re)load reference data; safe to repeat, never overwrites existing rows
npm run db:setup     # migrate, then seed once (this is what the Vercel build runs)
npm run db:status    # list applied migrations
```

Locally the scripts read `.env.local` (create it with `vercel env pull .env.local`) and then `.env`.

## How deployment works

`package.json` defines `vercel-build` as `npm run db:setup && next build`, so every Vercel deploy:

1. applies any new migrations (a Postgres advisory lock makes simultaneous builds safe), then
2. loads the reference data **only the first time** (recorded in the `schema_migrations` table as
   `seed:reference-data-v1`), so rows you delete in the admin area are never re-created, then
3. builds the site.

Preview deployments use whatever `DATABASE_URL*` values are scoped to Preview. With the Neon integration enabled for
Preview, each preview gets its own database branch, so previews never touch production data.

## Changing the schema

Add a new entry to `MIGRATIONS` in `src/server/schema.ts` with a new id (for example `0002_add_something`).
Never edit a migration that has already been deployed. It runs automatically on the next deploy.

## Notes

- Timestamps are stored as ISO-8601 text on purpose; the application builds and compares them as strings.
- Seats cannot be double-booked: a unique constraint on `(schedule_id, travel_date, seat_number)` decides the race.
  Hotel rooms are protected by a row lock on the room type while a booking is created.
- Tests run against an in-memory Postgres (PGlite), so `npm test` needs no database or network.
- Backups: use Neon's point-in-time restore (check your plan's retention window) and test a restore.
