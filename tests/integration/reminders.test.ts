// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: reminder processing (idempotent, notifications created).
 * RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("reminders integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let reminders: any;
  let eq: any;
  let and: any;

  let tenantId = "";
  let doctorId = "";
  let patientId = "";
  let serviceId = "";
  let apptId = "";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    reminders = await import("@/lib/services/reminders");
    eq = (await import("drizzle-orm")).eq;
    and = (await import("drizzle-orm")).and;

    const slug = `rem-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db.insert(schema.tenants).values({ name: "Reminder Clinic", slug }).returning();
    tenantId = tenant.id;
    const [doc] = await db
      .insert(schema.users)
      .values({ email: `${slug}@doc.test`, passwordHash: "x", name: "dr. Reminder" })
      .returning();
    doctorId = doc.id;
    await db.insert(schema.memberships).values({ tenantId, userId: doctorId, role: "doctor", status: "active" });
    const [pat] = await db.insert(schema.patients).values({ tenantId, fullName: "Pasien Reminder" }).returning();
    patientId = pat.id;
    const [svc] = await db
      .insert(schema.services)
      .values({ tenantId, name: "Kontrol", durationMin: 30, priceCents: 10000000, isActive: true })
      .returning();
    serviceId = svc.id;

    const start = new Date(Date.now() + 3 * 3600 * 1000); // in 3 hours (future)
    const [appt] = await db
      .insert(schema.appointments)
      .values({
        tenantId,
        patientId,
        doctorId,
        serviceId,
        startAt: start,
        endAt: new Date(start.getTime() + 30 * 60000),
        status: "booked",
      })
      .returning();
    apptId = appt.id;

    // Reminder due in the past → should process now.
    await db.insert(schema.notificationJobs).values({
      tenantId,
      appointmentId: apptId,
      type: "reminder_h1",
      channel: "inapp",
      status: "pending",
      scheduledAt: new Date(Date.now() - 60_000),
    });
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (doctorId) await db.delete(schema.users).where(eq(schema.users.id, doctorId));
    await client?.end();
  });

  it("processes a due reminder: job→sent and staff notified", async () => {
    const res = await reminders.processDueReminders(new Date(), tenantId);
    expect(res.processed).toBeGreaterThanOrEqual(1);
    expect(res.sent).toBeGreaterThanOrEqual(1);

    const [job] = await db
      .select()
      .from(schema.notificationJobs)
      .where(and(eq(schema.notificationJobs.tenantId, tenantId), eq(schema.notificationJobs.appointmentId, apptId)));
    expect(job.status).toBe("sent");

    const notifs = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.tenantId, tenantId));
    expect(notifs.length).toBeGreaterThanOrEqual(1);
    expect(notifs[0].title).toMatch(/Pengingat/);
  });

  it("is idempotent: a second run does not re-notify", async () => {
    const before = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.tenantId, tenantId));
    const res = await reminders.processDueReminders(new Date(), tenantId);
    expect(res.sent).toBe(0); // job already 'sent' → not pending
    const after = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.tenantId, tenantId));
    expect(after.length).toBe(before.length);
  });

  it("cancels a reminder whose appointment was cancelled", async () => {
    // New appointment + due job, then cancel the appointment.
    const start = new Date(Date.now() + 2 * 3600 * 1000);
    const [appt2] = await db
      .insert(schema.appointments)
      .values({
        tenantId,
        patientId,
        doctorId,
        serviceId,
        startAt: start,
        endAt: new Date(start.getTime() + 30 * 60000),
        status: "cancelled",
      })
      .returning();
    const [job2] = await db
      .insert(schema.notificationJobs)
      .values({
        tenantId,
        appointmentId: appt2.id,
        type: "reminder_h1",
        channel: "inapp",
        status: "pending",
        scheduledAt: new Date(Date.now() - 60_000),
      })
      .returning();

    const res = await reminders.processDueReminders(new Date(), tenantId);
    expect(res.cancelled).toBeGreaterThanOrEqual(1);
    const [fresh] = await db
      .select()
      .from(schema.notificationJobs)
      .where(eq(schema.notificationJobs.id, job2.id));
    expect(fresh.status).toBe("cancelled");
  });
});
