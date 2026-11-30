/**
 * Klinika — Database seed (realistic, fully fictional demo data).
 *
 * Creates 3 tenants with users, services, schedules, patients, appointments
 * (past/today/future), medical notes, subscriptions, invoices, payments,
 * notifications, reminder jobs, audit logs, API keys and a webhook endpoint.
 *
 * Usage:
 *   pnpm db:migrate   # ensure schema exists
 *   pnpm db:seed
 *
 * All data is fictional. Demo password for every user: "Password123!"
 */
import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, client } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/password";
import { encryptSecret, hashApiKey } from "../src/lib/services/webhook";
import {
  plans,
  tenants,
  users,
  memberships,
  services,
  doctorSchedules,
  patients,
  appointments,
  medicalNotes,
  subscriptions,
  invoices,
  payments,
  notifications,
  notificationJobs,
  auditLogs,
  apiKeys,
  webhookEndpoints,
} from "../src/lib/db/schema";

const DEMO_PASSWORD = "Password123!";

// Deterministic PRNG so the demo dataset is reproducible.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260101);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const pickN = <T>(arr: T[], n: number): T[] => {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length; i++) {
    out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  }
  return out;
};

// Start-of-day helper (UTC midnight) + day offset.
function dayStart(offsetDays: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d;
}
function atHour(base: Date, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}
function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + days);
  return x;
}

async function main() {
  console.log("Seeding database…");

  // Clean slate (order-independent thanks to CASCADE).
  await db.execute(
    sql`TRUNCATE TABLE tenants, users, plans RESTART IDENTITY CASCADE;`,
  );

  /* ---------------------------------------------------------------- Plans */
  const [planFree, planPro, planClinic] = await db
    .insert(plans)
    .values([
      {
        code: "free",
        name: "Free Trial",
        priceCents: 0,
        maxStaff: 3,
        maxAppointmentsMonth: 50,
        features: { reminders: false, reports: "basic", api: false },
      },
      {
        code: "pro",
        name: "Pro",
        priceCents: 19900000, // Rp199.000
        maxStaff: 15,
        maxAppointmentsMonth: 1000,
        features: { reminders: true, reports: "full", api: true },
      },
      {
        code: "clinic",
        name: "Clinic",
        priceCents: 49900000, // Rp499.000
        maxStaff: 50,
        maxAppointmentsMonth: 5000,
        features: { reminders: true, reports: "full", api: true, priority: true },
      },
    ])
    .returning();

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  type TenantSpec = {
    name: string;
    slug: string;
    plan: { id: string; code: string; priceCents: number };
    services: { name: string; durationMin: number; priceCents: number }[];
    staff: { name: string; email: string; role: "owner" | "admin" | "doctor" | "receptionist" }[];
  };

  const tenantSpecs: TenantSpec[] = [
    {
      name: "Klinik Sehat Bersama",
      slug: "sehat-bersama",
      plan: { id: planPro.id, code: "pro", priceCents: planPro.priceCents },
      services: [
        { name: "Konsultasi Umum", durationMin: 30, priceCents: 15000000 },
        { name: "Pemeriksaan Fisik", durationMin: 45, priceCents: 25000000 },
        { name: "Vaksinasi", durationMin: 30, priceCents: 18000000 },
        { name: "Kontrol Rutin", durationMin: 30, priceCents: 12000000 },
        { name: "Pemeriksaan Lab", durationMin: 60, priceCents: 35000000 },
      ],
      staff: [
        { name: "dr. Ayu Prameswari", email: "owner@sehatbersama.test", role: "owner" },
        { name: "Rian Admin", email: "admin@sehatbersama.test", role: "admin" },
        { name: "dr. Bagus Hartono", email: "bagus@sehatbersama.test", role: "doctor" },
        { name: "dr. Citra Dewi", email: "citra@sehatbersama.test", role: "doctor" },
        { name: "Sinta Resepsionis", email: "sinta@sehatbersama.test", role: "receptionist" },
      ],
    },
    {
      name: "DentalCare Plus",
      slug: "dentalcare-plus",
      plan: { id: planClinic.id, code: "clinic", priceCents: planClinic.priceCents },
      services: [
        { name: "Scaling Gigi", durationMin: 45, priceCents: 30000000 },
        { name: "Tambal Gigi", durationMin: 60, priceCents: 45000000 },
        { name: "Konsultasi Ortho", durationMin: 30, priceCents: 20000000 },
        { name: "Pemutihan Gigi", durationMin: 60, priceCents: 60000000 },
      ],
      staff: [
        { name: "drg. Dimas Saputra", email: "owner@dentalcare.test", role: "owner" },
        { name: "drg. Eka Lestari", email: "eka@dentalcare.test", role: "doctor" },
        { name: "Fajar Resepsionis", email: "fajar@dentalcare.test", role: "receptionist" },
      ],
    },
    {
      name: "PhysioCare Studio",
      slug: "physiocare",
      plan: { id: planFree.id, code: "free", priceCents: 0 },
      services: [
        { name: "Fisioterapi Sesi", durationMin: 45, priceCents: 20000000 },
        { name: "Konsultasi Nyeri", durationMin: 30, priceCents: 15000000 },
        { name: "Terapi Pijat Medis", durationMin: 60, priceCents: 25000000 },
      ],
      staff: [
        { name: "Gita Fisioterapis", email: "owner@physiocare.test", role: "owner" },
        { name: "Hadi Terapis", email: "hadi@physiocare.test", role: "doctor" },
      ],
    },
  ];

  const patientFirst = ["Budi", "Siti", "Agus", "Rina", "Joko", "Maya", "Tono", "Lestari", "Andi", "Wati", "Dewi", "Eko", "Putri", "Bayu", "Nina"];
  const patientLast = ["Santoso", "Wijaya", "Kurniawan", "Halim", "Pratama", "Sari", "Nugroho", "Rahayu", "Firmansyah", "Anggraini"];

  for (const spec of tenantSpecs) {
    const [tenant] = await db
      .insert(tenants)
      .values({ name: spec.name, slug: spec.slug, timezone: "Asia/Jakarta", locale: "id" })
      .returning();

    // Subscription
    const now = new Date();
    await db.insert(subscriptions).values({
      tenantId: tenant.id,
      planId: spec.plan.id,
      status: spec.plan.code === "free" ? "trialing" : "active",
      currentPeriodStart: addDays(now, -15),
      currentPeriodEnd: addDays(now, 15),
      trialEndsAt: spec.plan.code === "free" ? addDays(now, 14) : null,
    });

    // Users + memberships
    const doctors: { id: string; name: string }[] = [];
    let ownerId = "";
    for (const s of spec.staff) {
      const [u] = await db
        .insert(users)
        .values({
          email: s.email,
          passwordHash,
          name: s.name,
          emailVerifiedAt: now,
          locale: "id",
        })
        .returning();
      if (s.role === "owner") ownerId = u.id;
      if (s.role === "doctor") doctors.push({ id: u.id, name: s.name });
      await db.insert(memberships).values({
        tenantId: tenant.id,
        userId: u.id,
        role: s.role,
        status: "active",
      });
    }

    // Services
    const svcRows = await db
      .insert(services)
      .values(
        spec.services.map((s) => ({
          tenantId: tenant.id,
          name: s.name,
          durationMin: s.durationMin,
          priceCents: s.priceCents,
        })),
      )
      .returning();

    // Doctor schedules: Mon–Sat 09:00–17:00, 30-min slots
    for (const doc of doctors) {
      for (const weekday of [1, 2, 3, 4, 5, 6]) {
        await db.insert(doctorSchedules).values({
          tenantId: tenant.id,
          doctorId: doc.id,
          weekday,
          startTime: "09:00:00",
          endTime: "17:00:00",
          slotMinutes: 30,
        });
      }
    }

    // Patients
    const patientRows = await db
      .insert(patients)
      .values(
        Array.from({ length: 24 }).map(() => {
          const fn = pick(patientFirst);
          const ln = pick(patientLast);
          return {
            tenantId: tenant.id,
            fullName: `${fn} ${ln}`,
            phone: `08${Math.floor(1000000000 + rand() * 8999999999)}`,
            email: `${fn.toLowerCase()}.${ln.toLowerCase()}${Math.floor(rand() * 100)}@example.test`,
            dob: `19${70 + Math.floor(rand() * 30)}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`,
          };
        }),
      )
      .returning();

    // Appointments across -30..+7 days
    const hours = [9, 10, 11, 13, 14, 15, 16];
    for (let offset = -30; offset <= 7; offset++) {
      const base = dayStart(offset);
      for (const doc of doctors) {
        const chosenHours = pickN(hours, 1 + Math.floor(rand() * 3));
        for (const hour of chosenHours) {
          const svc = pick(svcRows);
          const patient = pick(patientRows);
          const start = atHour(base, hour);
          const end = new Date(start.getTime() + svc.durationMin * 60000);

          let status: (typeof appointments.$inferInsert)["status"];
          if (offset < 0) {
            const r = rand();
            status = r < 0.72 ? "completed" : r < 0.85 ? "no_show" : "cancelled";
          } else if (offset === 0) {
            const r = rand();
            status = r < 0.3 ? "arrived" : r < 0.5 ? "in_progress" : r < 0.8 ? "booked" : "confirmed";
          } else {
            status = rand() < 0.6 ? "booked" : "confirmed";
          }

          const [appt] = await db
            .insert(appointments)
            .values({
              tenantId: tenant.id,
              patientId: patient.id,
              doctorId: doc.id,
              serviceId: svc.id,
              startAt: start,
              endAt: end,
              status,
              source: rand() < 0.4 ? "public" : "staff",
              createdBy: ownerId,
            })
            .returning();

          // Medical note for completed visits (about half)
          if (status === "completed" && rand() < 0.5) {
            await db.insert(medicalNotes).values({
              tenantId: tenant.id,
              appointmentId: appt.id,
              patientId: patient.id,
              authorId: doc.id,
              content: pick([
                "Pasien dalam kondisi baik. Keluhan ringan, diberi edukasi dan resep.",
                "Pemeriksaan rutin, hasil normal. Jadwalkan kontrol 3 bulan.",
                "Keluhan nyeri berkurang setelah terapi. Lanjutkan latihan di rumah.",
                "Tindakan selesai tanpa komplikasi. Instruksi pasca-perawatan diberikan.",
              ]),
            });
          }

          // Reminder job for upcoming confirmed/booked appointments
          if ((status === "booked" || status === "confirmed") && offset >= 0) {
            await db.insert(notificationJobs).values({
              tenantId: tenant.id,
              appointmentId: appt.id,
              type: "reminder_h1",
              channel: "inapp",
              status: offset === 0 ? "sent" : "pending",
              scheduledAt: addDays(start, -1),
              sentAt: offset === 0 ? new Date() : null,
            });
          }
        }
      }
    }

    // Invoices + payments for paid plans
    if (spec.plan.code !== "free") {
      const [invPaid] = await db
        .insert(invoices)
        .values({
          tenantId: tenant.id,
          number: `INV-${spec.slug.toUpperCase()}-0001`,
          planCode: spec.plan.code,
          amountCents: spec.plan.priceCents,
          status: "paid",
          periodStart: addDays(now, -30),
          periodEnd: now,
          issuedAt: addDays(now, -30),
          paidAt: addDays(now, -29),
        })
        .returning();
      await db.insert(payments).values({
        tenantId: tenant.id,
        invoiceId: invPaid.id,
        provider: "mock",
        providerRef: `mock_${randomBytes(6).toString("hex")}`,
        amountCents: spec.plan.priceCents,
        status: "succeeded",
        paidAt: addDays(now, -29),
        rawPayload: { method: "mock_card", last4: "4242" },
      });
      await db.insert(invoices).values({
        tenantId: tenant.id,
        number: `INV-${spec.slug.toUpperCase()}-0002`,
        planCode: spec.plan.code,
        amountCents: spec.plan.priceCents,
        status: "open",
        periodStart: now,
        periodEnd: addDays(now, 30),
        issuedAt: now,
      });
    }

    // In-app notifications for owner
    await db.insert(notifications).values([
      {
        tenantId: tenant.id,
        userId: ownerId,
        title: "Selamat datang di Klinika",
        body: "Akun klinik Anda siap digunakan. Lengkapi layanan dan jadwal dokter.",
      },
      {
        tenantId: tenant.id,
        userId: ownerId,
        title: "Ringkasan harian",
        body: "Ada appointment terjadwal hari ini. Buka dashboard untuk detail.",
      },
    ]);

    // Audit logs
    await db.insert(auditLogs).values([
      { tenantId: tenant.id, actorId: ownerId, action: "tenant.created", entityType: "tenant", entityId: tenant.id, metadata: { slug: spec.slug } },
      { tenantId: tenant.id, actorId: ownerId, action: "subscription.activated", entityType: "subscription", metadata: { plan: spec.plan.code } },
      { tenantId: tenant.id, actorId: ownerId, action: "auth.login", entityType: "user", metadata: { method: "password" } },
    ]);

    // API key + webhook endpoint for paid plans
    if (spec.plan.code !== "free") {
      const rawKey = `klk_${randomBytes(16).toString("hex")}`;
      const keyHash = scryptSync(rawKey, "klinika-api-salt", 32).toString("hex");
      await db.insert(apiKeys).values({
        tenantId: tenant.id,
        name: "Default API Key",
        keyHash,
        prefix: rawKey.slice(0, 12),
        scopes: ["appointments:read", "patients:read", "services:read"],
      });
      // Demo endpoint points at the built-in sink so the round-trip is testable.
      // Its signing secret equals WEBHOOK_SINK_SECRET so the sink verifies it.
      const sinkSecret = process.env.WEBHOOK_SINK_SECRET || "demo-sink-secret-change-me";
      await db.insert(webhookEndpoints).values({
        tenantId: tenant.id,
        url: `${process.env.AUTH_URL || "http://localhost:3000"}/api/webhooks/sink`,
        secretHash: await hashApiKey(sinkSecret),
        secretCiphertext: await encryptSecret(sinkSecret),
        events: ["appointment.created", "appointment.completed", "invoice.paid"],
        isActive: true,
      });
    }
  }

  // Summary
  const counts = await db.execute(sql`
    SELECT
      (SELECT count(*) FROM tenants) AS tenants,
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM appointments) AS appointments,
      (SELECT count(*) FROM patients) AS patients,
      (SELECT count(*) FROM invoices) AS invoices;
  `);
  console.log("✔ Seed complete.");
  console.log("  Counts:", counts[0]);
  console.log(`  Demo login (all users): password = "${DEMO_PASSWORD}"`);
  console.log("  Example owner: owner@sehatbersama.test");
}

main()
  .then(() => client.end())
  .catch(async (err) => {
    console.error("✖ Seed failed:", err);
    await client.end();
    process.exit(1);
  });
