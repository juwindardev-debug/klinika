// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: API key auth + scopes + tenant scoping for /api/v1 logic.
 * RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("api keys integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let keys: any;
  let eq: any;
  let tenantId = "";
  let otherTenantId = "";
  let rawKey = "";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    keys = await import("@/lib/services/api-keys");
    eq = (await import("drizzle-orm")).eq;

    const slug = `api-${Math.random().toString(36).slice(2, 10)}`;
    const [t] = await db.insert(schema.tenants).values({ name: "API Clinic", slug }).returning();
    tenantId = t.id;
    const [t2] = await db.insert(schema.tenants).values({ name: "Other Clinic", slug: slug + "-2" }).returning();
    otherTenantId = t2.id;

    const created = await keys.createApiKey(tenantId, "Test Key", ["services:read", "patients:read"]);
    rawKey = created.raw;
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (otherTenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, otherTenantId));
    await client?.end();
  });

  it("authenticates a valid key and resolves its tenant + scopes", async () => {
    const auth = await keys.authenticateApiKey(rawKey);
    expect(auth?.tenantId).toBe(tenantId);
    expect(auth?.scopes).toContain("services:read");
  });

  it("rejects an invalid key", async () => {
    expect(await keys.authenticateApiKey("klk_live_invalid")).toBeNull();
  });

  it("rejects a revoked key", async () => {
    const { raw } = await keys.createApiKey(tenantId, "Temp", ["services:read"]);
    const auth = await keys.authenticateApiKey(raw);
    await keys.revokeApiKey(tenantId, auth!.keyId);
    expect(await keys.authenticateApiKey(raw)).toBeNull();
  });

  it("lists only this tenant's keys", async () => {
    const rows = await keys.listApiKeys(tenantId);
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.every((r: any) => r.id)).toBe(true);
    const other = await keys.listApiKeys(otherTenantId);
    expect(other).toHaveLength(0);
  });
});
