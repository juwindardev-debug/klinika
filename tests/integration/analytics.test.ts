// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: analytics aggregation from real data. RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

function jakartaYMD(offsetDays = 0): string {
  const base = new Date();
  const d2 = new Date(base.getTime() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d2);
}

d("analytics integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let analytics: any;
  let eq: any;
  let tenantId = "";
  let userId = "";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    analytics = await import("@/lib/services/analytics");
    eq = (await import("drizzle-orm")).eq;

    const slug = `ana-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db.insert(schema.tenants).values({ name: "Analytics Test", slug }).returning();
    tenantId = tenant.id;

    const [doc] = await db
      .insert(schema.users)
      .values({ email: `${slug}@doc.test`, passwordHash: "x", name: "dr. Analytics" })
      .returning();
    userId = doc.id;
    await db.insert(schema.memberships).values({ tenantId, userId, role: "doctor", status: "active" });

    const [svc] = await db
      .insert(schema.services)
      .values({ tenantId, name: "Konsultasi", durationMin: 30, priceCents: 15000000, isActive: true })
      .returning();

    const [p1] = await db.insert(schema.patients).values({ tenantId, fullName: "Pasien A" }).returning();
    const [p2] = await db.insert(schema.patients).values({ tenantId, fullName: "Pasien B" }).returning();

    const mk = (dateYMD: string, time: string, status: string, patientId: string) => {
      const start = new Date(`${dateYMD}T${time}:00+07:00`);
      const end = new Date(start.getTime() + 30 * 60000);
      return db.insert(schema.appointments).values({
        tenantId,
        patientId,
        doctorId: userId,
        serviceId: svc.id,
        startAt: start,
        endAt: end,
        status,
      });
    };
    await mk(jakartaYMD(0), "09:00", "booked", p1.id);
    await mk(jakartaYMD(0), "10:00", "completed", p2.id);
    await mk(jakartaYMD(-3), "11:00", "no_show", p1.id);
    await mk(jakartaYMD(-5), "11:00", "completed", p2.id);

    // Paid invoice this month.
    await db.insert(schema.invoices).values({
      tenantId,
      number: `INV-ANA-${slug}`,
      amountCents: 20000000,
      status: "paid",
      paidAt: new Date(),
      issuedAt: new Date(),
    });
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (userId) await db.delete(schema.users).where(eq(schema.users.id, userId));
    await client?.end();
  });

  it("computes KPIs from real data", async () => {
    const a = await analytics.getAnalytics(tenantId);
    expect(a.kpi.appointmentsToday).toBe(2);
    expect(a.kpi.newPatients30d).toBe(2);
    expect(a.kpi.activeStaff).toBe(1);
    expect(a.kpi.activeServices).toBe(1);
    expect(a.kpi.revenueThisMonthCents).toBe(20000000);
    // 4 appts in 30d, 1 no_show → 0.25
    expect(a.kpi.noShowRate30d).toBeCloseTo(0.25, 5);
  });

  it("returns a 14-point appointment trend", async () => {
    const a = await analytics.getAnalytics(tenantId);
    expect(a.appointmentTrend).toHaveLength(14);
    const total = a.appointmentTrend.reduce((s: number, p: { count: number }) => s + p.count, 0);
    expect(total).toBe(4);
  });

  it("breaks down statuses and ranks doctors", async () => {
    const a = await analytics.getAnalytics(tenantId);
    const map = new Map(
      a.statusBreakdown.map((s: { status: string; count: number }) => [s.status, s.count]),
    );
    expect(map.get("no_show")).toBe(1);
    expect(map.get("completed")).toBe(2);
    expect(a.topDoctors).toHaveLength(1);
    expect(a.topDoctors[0].name).toBe("dr. Analytics");
    expect(a.topDoctors[0].count).toBe(4);
  });

  it("returns a 6-point revenue trend", async () => {
    const a = await analytics.getAnalytics(tenantId);
    expect(a.revenueTrend).toHaveLength(6);
    const total = a.revenueTrend.reduce((s: number, p: { cents: number }) => s + p.cents, 0);
    expect(total).toBe(20000000);
  });
});
