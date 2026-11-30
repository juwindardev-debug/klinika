// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: billing flow (subscribe → pay → webhook → activate) and
 * quota enforcement. Requires a migrated + SEEDED database (plans exist).
 * Gated behind RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("billing integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let billing: any;
  let webhook: any;
  let ServiceError: any;
  let eq: any;

  let tenantId = "";
  let ownerId = "";
  const secret = "whsec_integration_test";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    billing = await import("@/lib/services/billing");
    webhook = await import("@/lib/services/webhook");
    ServiceError = (await import("@/lib/services/errors")).ServiceError;
    eq = (await import("drizzle-orm")).eq;

    const slug = `bill-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db.insert(schema.tenants).values({ name: "Billing Test", slug }).returning();
    tenantId = tenant.id;

    const [owner] = await db
      .insert(schema.users)
      .values({ email: `${slug}@owner.test`, passwordHash: "x", name: "Owner Test" })
      .returning();
    ownerId = owner.id;
    await db.insert(schema.memberships).values({ tenantId, userId: ownerId, role: "owner", status: "active" });

    const [free] = await db.select().from(schema.plans).where(eq(schema.plans.code, "free")).limit(1);
    const now = new Date();
    await db.insert(schema.subscriptions).values({
      tenantId,
      planId: free.id,
      status: "trialing",
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 14 * 86400000),
      trialEndsAt: new Date(now.getTime() + 14 * 86400000),
    });
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (ownerId) await db.delete(schema.users).where(eq(schema.users.id, ownerId));
    await client?.end();
  });

  it("shows current billing state on the free plan", async () => {
    const state = await billing.getBillingState(tenantId);
    expect(state.plan.code).toBe("free");
    expect(state.usage.staff).toBe(1);
  });

  it("blocks adding staff beyond the free plan limit", async () => {
    // free plan allows 3 staff; we have 1 → add 2 more to reach the limit.
    const free = await db.select().from(schema.plans).where(eq(schema.plans.code, "free")).limit(1);
    expect(free[0].maxStaff).toBe(3);
    for (let i = 0; i < 2; i++) {
      const [u] = await db
        .insert(schema.users)
        .values({ email: `extra${i}-${tenantId.slice(0, 6)}@t.test`, passwordHash: "x", name: `Extra ${i}` })
        .returning();
      await db.insert(schema.memberships).values({ tenantId, userId: u.id, role: "doctor", status: "active" });
    }
    await expect(billing.assertCanAddStaff(tenantId)).rejects.toBeInstanceOf(ServiceError);
  });

  it("subscribes to Pro → creates an open invoice", async () => {
    const res = await billing.subscribe(tenantId, "pro");
    expect(res.invoiceId).toBeTruthy();
    const state = await billing.getBillingState(tenantId);
    const inv = state.invoices.find((i: any) => i.id === res.invoiceId);
    expect(inv?.status).toBe("open");
    expect(inv?.planCode).toBe("pro");
  });

  it("pays via mock provider and activates the plan through a signed webhook", async () => {
    const state = await billing.getBillingState(tenantId);
    const openInvoice = state.invoices.find((i: any) => i.status === "open");
    expect(openInvoice).toBeTruthy();

    const { body, signature } = await billing.payInvoiceMock(tenantId, openInvoice.id, secret);
    expect(await webhook.verifyMockSignature(secret, body, signature)).toBe(true);

    await billing.applyPaymentSucceeded(JSON.parse(body));

    const after = await billing.getBillingState(tenantId);
    expect(after.plan.code).toBe("pro");
    expect(after.subscription.status).toBe("active");
    const paid = after.invoices.find((i: any) => i.id === openInvoice.id);
    expect(paid?.status).toBe("paid");
  });

  it("allows adding more staff after upgrading to Pro", async () => {
    await expect(billing.assertCanAddStaff(tenantId)).resolves.toBeUndefined();
  });

  it("rejects a webhook with an invalid signature", async () => {
    const bad = await webhook.verifyMockSignature(secret, "{}", "deadbeef");
    expect(bad).toBe(false);
  });
});
