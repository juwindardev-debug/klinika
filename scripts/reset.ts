/**
 * Reset the database: truncate all application data (keeps schema/migrations).
 * Usage: pnpm db:reset
 */
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db, client } from "../src/lib/db";

async function main() {
  console.log("Resetting database (truncating all data)…");
  await db.execute(
    sql`TRUNCATE TABLE tenants, users, plans RESTART IDENTITY CASCADE;`,
  );
  console.log("✔ Database reset.");
}

main()
  .then(() => client.end())
  .catch(async (err) => {
    console.error("✖ Reset failed:", err);
    await client.end();
    process.exit(1);
  });
