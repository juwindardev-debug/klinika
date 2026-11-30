// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: public booking flow (tenant resolution, patient dedupe,
 * appointment creation, anti-double-booking) + reminder job creation.
 * RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

const DATE = "2031-03-03"; // Monday-ish; weekday computed at runtime

d("public booking integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let pb: any;
  let ServiceError: any;
  let format: any;
  let eq: any;

  let tenantId = "";
  let doctorId = "";
  let serviceId = "";
  const slug = `pub-${Math.random().toString(36).slice(2, 10)}`;

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    pb = await import("@/lib/services/public-booking");
    ServiceError = (await import("@/lib/services/errors")).ServiceError;
    format = await import("@/lib/utils/format");
    eq = (await import("drizzle-orm")).eq;

    const [tenant] = await db.insert(schema.tenants).values({ name: "Public Clinic", slug }).returning();
    tenantId = tenant.id;
    const [doc] = await db
      .insert(schema.users)
      .values({ email: `${slug}@doc.test`, passwordHash: "x", name: "dr. Public" })
      .returning();
    doctorId = doc.id;
    await db.insert(schema.memberships).values({ tenantId, userId: doctorId, role: "doctor", status: "active" });

    const weekday = format.jakartaWeekday(DATE);
    await db.insert(schema.doctorSchedules).values({
      tenantId,
      doctorId,
      weekday,
      startTime: "09:00:00",
      endTime: "12:00:00",
      slotMinutes: 30,
    });

    const [svc] = await db
      .insert(schema.services)
      .values({ tenantId, name: "Konsultasi", durationMin: 30, priceCents: 15000000, isActive: true })
      .returning();
    serviceId = svc.id;

    const [plan] = await db.select().from(schema.plans).where(eq(schema.plans.code, "free")).limit(1);
    const now = new Date();
    await db.insert(schema.subscriptions).values({
      tenantId,
      planId: plan.id,
      status: "active",
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 30 * 86400000),
    });
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (doctorId) await db.delete(schema.users).where(eq(schema.users.id, doctorId));
    await client?.end();
  });

  it("resolves the public clinic and lists public services/doctors", async () => {
    const t = await pb.resolvePublicTenant(slug);
    expect(t?.name).toBe("Public Clinic");
    const services = await pb.listPublicServices(tenantId);
    expect(services).toHaveLength(1);
    const doctors = await pb.listPublicDoctors(tenantId);
    expect(doctors.map((x: any) => x.name)).toContain("dr. Public");
  });

  it("creates a booking and dedupes the patient by phone", async () => {
    const r1 = await pb.createPublicBooking({
      slug,
      serviceId,
      doctorId,
      date: DATE,
      time: "09:00",
      fullName: "Budi Publik",
      phone: "081200000001",
    });
    expect(r1.appointmentId).toBeTruthy();
    expect(r1.clinicName).toBe("Public Clinic");

    // Same phone, different slot → same patient reused.
    await pb.createPublicBooking({
      slug,
      serviceId,
      doctorId,
      date: DATE,
      time: "10:00",
      fullName: "Budi Publik",
      phone: "081200000001",
    });
    const pats = await db.select().from(schema.patients).where(eq(schema.patients.tenantId, tenantId));
    expect(pats).toHaveLength(1);
  });

  it("creates a reminder job for a public booking", async () => {
    const jobs = await db
      .select()
      .from(schema.notificationJobs)
      .where(eq(schema.notificationJobs.tenantId, tenantId));
    expect(jobs.length).toBeGreaterThanOrEqual(2);
    expect(jobs.every((j: any) => j.type === "reminder_h1" && j.status === "pending")).toBe(true);
  });

  it("rejects a double-booked public slot", async () => {
    await expect(
      pb.createPublicBooking({
        slug,
        serviceId,
        doctorId,
        date: DATE,
        time: "09:15",
        fullName: "Orang Lain",
        phone: "081200000002",
      }),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("rejects an unknown clinic slug", async () => {
    await expect(
      pb.createPublicBooking({
        slug: "does-not-exist-xyz",
        serviceId,
        doctorId,
        date: DATE,
        time: "11:00",
        fullName: "X",
        phone: "0812",
      }),
    ).rejects.toBeInstanceOf(ServiceError);
  });
});
