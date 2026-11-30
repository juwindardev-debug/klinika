// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: appointment service (CRUD, anti-overlap, status machine)
 * against a real PostgreSQL. Gated behind RUN_DB_TESTS=1.
 *
 *   RUN_DB_TESTS=1 DATABASE_URL=... pnpm test
 *
 * App/DB modules are imported lazily inside beforeAll so that the normal
 * (DB-free) test run never evaluates them.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("appointments service integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let catalog: any;
  let patientsSvc: any;
  let apptsSvc: any;
  let format: any;
  let ServiceError: any;

  let tenantId = "";
  let doctorId = "";
  let patientId = "";
  let serviceId = "";
  const DATE = "2030-01-07"; // arbitrary future date; weekday computed at runtime

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    catalog = await import("@/lib/services/catalog");
    patientsSvc = await import("@/lib/services/patients");
    apptsSvc = await import("@/lib/services/appointments");
    format = await import("@/lib/utils/format");
    ServiceError = (await import("@/lib/services/errors")).ServiceError;

    const slug = `test-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db
      .insert(schema.tenants)
      .values({ name: "Test Clinic", slug })
      .returning();
    tenantId = tenant.id;

    const [doctor] = await db
      .insert(schema.users)
      .values({ email: `${slug}@doc.test`, passwordHash: "x", name: "dr. Test" })
      .returning();
    doctorId = doctor.id;
    await db.insert(schema.memberships).values({
      tenantId,
      userId: doctorId,
      role: "doctor",
      status: "active",
    });

    // Schedule for the weekday of DATE, 09:00–12:00, 30-min slots.
    const weekday = format.jakartaWeekday(DATE);
    await db.insert(schema.doctorSchedules).values({
      tenantId,
      doctorId,
      weekday,
      startTime: "09:00:00",
      endTime: "12:00:00",
      slotMinutes: 30,
    });

    const svc = await catalog.createService(tenantId, {
      name: "Konsultasi",
      durationMin: 30,
      priceCents: 15000000,
    });
    serviceId = svc.id;

    const pat = await patientsSvc.createPatient(tenantId, { fullName: "Pasien Uji" });
    patientId = pat.id;

    // Give the tenant a valid subscription so quota checks pass.
    const { eq } = await import("drizzle-orm");
    let [freePlan] = await db.select().from(schema.plans).where(eq(schema.plans.code, "free")).limit(1);
    if (!freePlan) {
      [freePlan] = await db
        .insert(schema.plans)
        .values({ code: "free", name: "Free Trial", priceCents: 0, maxStaff: 50, maxAppointmentsMonth: 100000 })
        .returning();
    }
    const now = new Date();
    await db.insert(schema.subscriptions).values({
      tenantId,
      planId: freePlan.id,
      status: "active",
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 30 * 86400000),
    });
  });

  afterAll(async () => {
    if (tenantId) {
      await db.delete(schema.tenants).where((await import("drizzle-orm")).eq(schema.tenants.id, tenantId));
    }
    if (doctorId) {
      await db.delete(schema.users).where((await import("drizzle-orm")).eq(schema.users.id, doctorId));
    }
    await client?.end();
  });

  it("creates an appointment in a free slot", async () => {
    const { id } = await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: DATE, time: "09:00" },
      doctorId,
    );
    expect(id).toBeTruthy();
  });

  it("rejects an overlapping appointment (anti double-booking)", async () => {
    await expect(
      apptsSvc.createAppointment(
        tenantId,
        { patientId, doctorId, serviceId, date: DATE, time: "09:15" },
        doctorId,
      ),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("allows an adjacent (non-overlapping) appointment", async () => {
    const { id } = await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: DATE, time: "09:30" },
      doctorId,
    );
    expect(id).toBeTruthy();
  });

  it("rejects a slot outside working hours", async () => {
    await expect(
      apptsSvc.createAppointment(
        tenantId,
        { patientId, doctorId, serviceId, date: DATE, time: "20:00" },
        doctorId,
      ),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("enforces the status state machine", async () => {
    const list = await apptsSvc.listAppointmentsByDate(tenantId, DATE);
    const booked = list.find((a: any) => a.status === "booked");
    expect(booked).toBeTruthy();

    // booked -> arrived is allowed
    await apptsSvc.updateAppointmentStatus(tenantId, {
      appointmentId: booked.id,
      status: "arrived",
    });
    // arrived -> completed is NOT allowed (must go through in_progress)
    await expect(
      apptsSvc.updateAppointmentStatus(tenantId, {
        appointmentId: booked.id,
        status: "completed",
      }),
    ).rejects.toBeInstanceOf(ServiceError);
    // arrived -> in_progress -> completed
    await apptsSvc.updateAppointmentStatus(tenantId, {
      appointmentId: booked.id,
      status: "in_progress",
    });
    await apptsSvc.updateAppointmentStatus(tenantId, {
      appointmentId: booked.id,
      status: "completed",
    });
  });

  it("frees the slot when an appointment is cancelled", async () => {
    // 10:00 is free; book then cancel, then re-book same slot.
    const a = await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: DATE, time: "10:00" },
      doctorId,
    );
    await apptsSvc.updateAppointmentStatus(tenantId, {
      appointmentId: a.id,
      status: "cancelled",
      cancelReason: "test",
    });
    const b = await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: DATE, time: "10:00" },
      doctorId,
    );
    expect(b.id).toBeTruthy();
  });
});
