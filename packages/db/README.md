# @p2p-swap/db

Real, persistent Postgres schema for P2P Swap (replaces the old in-memory
`apps/web/lib/demo-store.ts`). Works with any Postgres instance — Supabase,
TiDB's Postgres-compatible offering isn't applicable here (TiDB is MySQL
wire-compatible, not Postgres), so if you want to stay on TiDB Cloud
specifically, swap `drizzle-orm/postgres-js` + `pg-core` for
`drizzle-orm/mysql2` + `mysql-core` and adjust `schema.ts` accordingly —
or point `DATABASE_URL` at a Postgres database (e.g. Supabase, Neon,
Vercel Postgres) and use it as-is.

## Setup

1. Create a Postgres database and grab its connection string.
   - Supabase: Project Settings → Database → Connection string → **Transaction pooler** (port 6543) — required for serverless/Vercel, add `?pgbouncer=true`.
2. Set `DATABASE_URL` in `apps/web/.env.local` (dev) and as a Vercel project
   env var (prod/preview), e.g.:
   `postgresql://postgres.xxxx:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
3. From the repo root: `npm run db:push` — this pushes `schema.ts` straight
   to the database (fine pre-launch; switch to real migrations once this is
   live with real user data).
4. Also set `AUTH_SECRET` (`npx auth secret` or `openssl rand -base64 32`)
   for NextAuth.

Nothing in `apps/web` falls back to the old demo store anymore — if
`DATABASE_URL` isn't set, the app fails loudly on startup instead of quietly
serving fake data.
