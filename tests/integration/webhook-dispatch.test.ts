// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Integration test: webhook enqueue on appointment creation + signed delivery
 * to a local receiver, with success and retry paths. RUN_DB_TESTS=1.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";

const RUN = process.env.RUN_DB_TESTS === "1" && !!process.env.DATABASE_URL;
const d = RUN ? describe : describe.skip;

d("webhook dispatch integration", () => {
  let db: any;
  let client: any;
  let schema: any;
  let apptsSvc: any;
  let wd: any;
  let eq: any;

  let server: http.Server;
  let port = 0;
  const received: { sig: string | null; body: string }[] = [];
  let failNext = false;

  let tenantId = "";
  let doctorId = "";
  let patientId = "";
  let serviceId = "";

  beforeAll(async () => {
    db = (await import("@/lib/db")).db;
    client = (await import("@/lib/db")).client;
    schema = await import("@/lib/db/schema");
    apptsSvc = await import("@/lib/services/appointments");
    wd = await import("@/lib/services/webhook-dispatch");
    eq = (await import("drizzle-orm")).eq;

    // Local receiver that records requests; fails when failNext=true.
    server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        received.push({ sig: (req.headers["x-klinika-signature"] as string) ?? null, body });
        if (failNext) {
          res.statusCode = 500;
          res.end("fail");
        } else {
          res.statusCode = 200;
          res.end("ok");
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, r));
    port = (server.address() as any).port;

    const slug = `wh-${Math.random().toString(36).slice(2, 10)}`;
    const [tenant] = await db.insert(schema.tenants).values({ name: "WH Clinic", slug }).returning();
    tenantId = tenant.id;
    const [doc] = await db
      .insert(schema.users)
      .values({ email: `${slug}@doc.test`, passwordHash: "x", name: "dr. WH" })
      .returning();
    doctorId = doc.id;
    await db.insert(schema.memberships).values({ tenantId, userId: doctorId, role: "doctor", status: "active" });
    const [pat] = await db.insert(schema.patients).values({ tenantId, fullName: "Pasien WH" }).returning();
    patientId = pat.id;
    const [svc] = await db
      .insert(schema.services)
      .values({ tenantId, name: "Layanan WH", durationMin: 30, priceCents: 10000000, isActive: true })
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

    const weekday = (await import("@/lib/utils/format")).jakartaWeekday("2031-06-02");
    await db.insert(schema.doctorSchedules).values({
      tenantId,
      doctorId,
      weekday,
      startTime: "09:00:00",
      endTime: "12:00:00",
      slotMinutes: 30,
    });

    // Endpoint pointing at the local receiver (secret = WEBHOOK_SINK_SECRET set in test env).
    await wd.createWebhookEndpoint(tenantId, `http://127.0.0.1:${port}/hook`, ["appointment.created"]);
  });

  afterAll(async () => {
    if (tenantId) await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantId));
    if (doctorId) await db.delete(schema.users).where(eq(schema.users.id, doctorId));
    await new Promise<void>((r) => server.close(() => r()));
    await client?.end();
  });

  it("enqueues a delivery when an appointment is created", async () => {
    await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: "2031-06-02", time: "09:00" },
      doctorId,
    );
    const deliveries = await wd.listDeliveries(tenantId);
    expect(deliveries.length).toBeGreaterThanOrEqual(1);
    expect(deliveries[0].event).toBe("appointment.created");
    expect(deliveries[0].status).toBe("pending");
  });

  it("delivers the pending webhook with a valid signature", async () => {
    const res = await wd.deliverDueDeliveries(new Date(), tenantId);
    expect(res.succeeded).toBeGreaterThanOrEqual(1);
    expect(received.length).toBeGreaterThanOrEqual(1);
    expect(received[0].sig).toMatch(/^t=\d+,v1=[0-9a-f]+$/);
    const deliveries = await wd.listDeliveries(tenantId);
    const done = deliveries.find((x: any) => x.status === "success");
    expect(done).toBeTruthy();
    expect(done.responseCode).toBe(200);
  });

  it("retries a failing endpoint (5xx → stays pending with attempts)", async () => {
    // New appointment → new delivery; make receiver fail.
    failNext = true;
    await apptsSvc.createAppointment(
      tenantId,
      { patientId, doctorId, serviceId, date: "2031-06-02", time: "10:00" },
      doctorId,
    );
    // Due now (nextRetryAt = now on enqueue) → but backoff sets a future time on retry.
    await wd.deliverDueDeliveries(new Date(), tenantId);
    const pending = (await wd.listDeliveries(tenantId)).find(
      (x: any) => x.status === "pending" && x.attempts >= 1,
    );
    expect(pending).toBeTruthy();
    expect(pending.responseCode).toBe(500);
  });
});
