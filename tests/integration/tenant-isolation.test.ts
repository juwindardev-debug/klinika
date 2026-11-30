// @vitest-environment node
/**
 * Integration test: Row-Level Security tenant isolation.
 *
 * Requires a running, migrated + seeded PostgreSQL and RUN_DB_TESTS=1.
 * Run with:  RUN_DB_TESTS=1 pnpm test
 *
 * It verifies that a NON-owner app role:
 *   - with tenant A context sees ONLY tenant A rows,
 *   - with no tenant context sees ZERO rows.
 * This is the core multi-tenant safety guarantee.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

let sql: ReturnType<typeof postgres>;
let globalTotal = 0;
let tenantATotal = 0;
let noContextTotal = 0;
let tenantAId = "";

d("RLS tenant isolation", () => {
  beforeAll(async () => {
    sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });

    // Ensure a non-owner role exists and can read tables.
    await sql.unsafe(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='app_user') THEN
          CREATE ROLE app_user LOGIN PASSWORD 'app_user_pw';
        END IF;
      END $$;
    `);
    await sql.unsafe(`GRANT USAGE ON SCHEMA public TO app_user;`);
    await sql.unsafe(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_user;`);

    const [g] = await sql`SELECT count(*)::int AS c FROM appointments`;
    globalTotal = g.c;

    const [t] = await sql`SELECT id::text AS id FROM tenants ORDER BY name LIMIT 1`;
    tenantAId = t.id;

    // As app_user with tenant A context (separate statements on the same
    // single pooled connection so SET ROLE / set_config persist).
    await sql.unsafe(`SELECT set_config('app.current_tenant', '${tenantAId}', false)`);
    await sql.unsafe(`SET ROLE app_user`);
    const rowsA = await sql.unsafe(`SELECT count(*)::int AS c FROM appointments`);
    tenantATotal = rowsA[0].c;
    await sql.unsafe(`RESET ROLE`);

    // As app_user with cleared context.
    await sql.unsafe(`SELECT set_config('app.current_tenant', '', false)`);
    await sql.unsafe(`SET ROLE app_user`);
    const rowsNone = await sql.unsafe(`SELECT count(*)::int AS c FROM appointments`);
    noContextTotal = rowsNone[0].c;
    await sql.unsafe(`RESET ROLE`);
  });

  afterAll(async () => {
    await sql?.end();
  });

  it("sees only its own tenant rows when scoped", () => {
    expect(tenantATotal).toBeGreaterThan(0);
    expect(tenantATotal).toBeLessThan(globalTotal);
  });

  it("sees zero rows with no tenant context", () => {
    expect(noContextTotal).toBe(0);
  });
});
