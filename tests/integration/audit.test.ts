// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: audit log append + filter + actor listing. RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("audit integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let audit: any;
  let eq: any;
  let tenantId = "";
  let actorId = "";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    audit = await import("@/lib/services/audit");
    eq = (await import("drizzle-orm")).eq;

    const slug = `aud-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db.insert(schema.tenants).values({ name: "Audit Test", slug }).returning();
    tenantId = tenant.id;
    const [actor] = await db
      .insert(schema.users)
      .values({ email: `${slug}@actor.test`, passwordHash: "x", name: "Auditor" })
      .returning();
    actorId = actor.id;

    await audit.logAudit({ tenantId, actorId, action: "patient.created", entityType: "patient", metadata: { name: "X" } });
    await audit.logAudit({ tenantId, actorId, action: "appointment.created", entityType: "appointment" });
    await audit.logAudit({ tenantId, actorId: null, action: "auth.login_failed", metadata: { email: "z@z.test" } });
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (actorId) await db.delete(schema.users).where(eq(schema.users.id, actorId));
    await client?.end();
  });

  it("lists all entries for the tenant, newest first", async () => {
    const rows = await audit.listAuditLogs(tenantId);
    expect(rows.length).toBe(3);
    expect(rows[0].createdAt.getTime()).toBeGreaterThanOrEqual(rows[2].createdAt.getTime());
  });

  it("filters by action prefix", async () => {
    const rows = await audit.listAuditLogs(tenantId, { action: "patient" });
    expect(rows).toHaveLength(1);
    expect(rows[0].action).toBe("patient.created");
  });

  it("filters by actor", async () => {
    const rows = await audit.listAuditLogs(tenantId, { actorId });
    expect(rows).toHaveLength(2);
    expect(rows.every((r: any) => r.actorId === actorId)).toBe(true);
  });

  it("resolves actor names and lists distinct actors", async () => {
    const rows = await audit.listAuditLogs(tenantId, { action: "patient" });
    expect(rows[0].actorName).toBe("Auditor");
    const actors = await audit.listAuditActors(tenantId);
    expect(actors.map((a: any) => a.id)).toContain(actorId);
  });
});
