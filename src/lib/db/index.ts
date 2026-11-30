/**
 * Database client.
 *
 * For M0 (local dev, scripts, tests) we use the `postgres` (postgres-js) driver,
 * which is simple and well-suited to Node. At deploy time (M8) on Cloudflare
 * Workers we will swap this for the `@neondatabase/serverless` HTTP driver —
 * the Drizzle query API and `schema` stay identical, so no call-site changes.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env and configure it.",
  );
}

// In serverless/edge, keep the pool small. For local scripts a single connection
// is fine; `max: 1` also keeps tests predictable.
const client = postgres(connectionString, {
  max: 5,
  prepare: false,
});

export const db = drizzle(client, { schema });
export { client, schema };
