import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Real database connection — set DATABASE_URL to your Postgres connection
// string (e.g. Supabase's connection pooler URL, port 6543, with
// `?pgbouncer=true`) as a Vercel project env var (or apps/web/.env.local
// for local dev). There is no fallback: without it, nothing that imports
// this module will work, on purpose — no silent drop back to in-memory
// demo data.
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. This app now requires a real Postgres database — " +
      "see packages/db/README.md."
  );
}

const client = postgres(connectionString, { prepare: false });
export const db = drizzle(client, { schema });
export * from "./schema";
