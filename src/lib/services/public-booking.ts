/**
 * Public (unauthenticated) booking.
 *
 * Resolves a clinic by its public slug, exposes only public-safe data
 * (services, doctor names — never emails or internal ids beyond what the
 * booking needs), deduplicates patients by phone, and creates an appointment
 * with `createdBy = null` / source `public`.
 *
 * All tenant data access is scoped by the resolved tenantId; RLS is the
 * backstop. Availability, working-hours and anti-double-booking are enforced
 * by the shared `createAppointment` path.
 */
import { and, eq, isNull } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { tenants, patients, services, memberships, users } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { inArray } from "drizzle-orm";
import { createAppointment } from "./appointments";
import { ServiceError } from "./errors";

export interface PublicTenant {
  id: string;
  name: string;
  slug: string;
}

export async function resolvePublicTenant(slug: string): Promise<PublicTenant | null> {
  const [t] = await db
    .select({ id: tenants.id, name: tenants.name, slug: tenants.slug })
    .from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.status, "active")))
    .limit(1);
  return t ?? null;
}

export interface PublicService {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
}

export async function listPublicServices(tenantId: string): Promise<PublicService[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
      })
      .from(services)
      .where(and(eq(services.tenantId, tenantId), eq(services.isActive, true)))
      .orderBy(services.name);
  });
}

export interface PublicDoctor {
  id: string;
  name: string;
}

export async function listPublicDoctors(tenantId: string): Promise<PublicDoctor[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({ id: memberships.userId })
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.role, "doctor"),
          eq(memberships.status, "active"),
        ),
      );
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return [];
    const staff = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, ids));
    return staff;
  });
}

export interface PublicBookingResult {
  appointmentId: string;
  date: string;
  time: string;
  serviceName: string;
  doctorName: string;
  clinicName: string;
}

export async function createPublicBooking(input: {
  slug: string;
  serviceId: string;
  doctorId: string;
  date: string;
  time: string;
  fullName: string;
  phone: string;
  email?: string;
  notes?: string;
}): Promise<PublicBookingResult> {
  const tenant = await resolvePublicTenant(input.slug);
  if (!tenant) throw new ServiceError("CLINIC_NOT_FOUND", "Klinik tidak ditemukan.");

  // Find or create the patient (dedupe by phone within the tenant).
  const phone = input.phone.trim();
  const patientId = await withTenant(tenant.id, async (tx) => {
    const [existing] = await tx
      .select({ id: patients.id })
      .from(patients)
      .where(
        and(
          eq(patients.tenantId, tenant.id),
          eq(patients.phone, phone),
          isNull(patients.deletedAt),
        ),
      )
      .limit(1);
    if (existing) return existing.id;
    const [created] = await tx
      .insert(patients)
      .values({
        tenantId: tenant.id,
        fullName: input.fullName.trim(),
        phone,
        email: input.email?.trim() || null,
        notes: input.notes?.trim() || null,
      })
      .returning({ id: patients.id });
    return created.id;
  });

  const { id } = await createAppointment(
    tenant.id,
    {
      patientId,
      doctorId: input.doctorId,
      serviceId: input.serviceId,
      date: input.date,
      time: input.time,
    },
    null, // public booking — no staff author
  );

  // Resolve display names for confirmation.
  const [svc] = await withTenant(tenant.id, (tx) =>
    tx
      .select({ name: services.name })
      .from(services)
      .where(and(eq(services.tenantId, tenant.id), eq(services.id, input.serviceId)))
      .limit(1),
  );
  const [doc] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, input.doctorId))
    .limit(1);

  return {
    appointmentId: id,
    date: input.date,
    time: input.time,
    serviceName: svc?.name ?? "Layanan",
    doctorName: doc?.name ?? "Dokter",
    clinicName: tenant.name,
  };
}
