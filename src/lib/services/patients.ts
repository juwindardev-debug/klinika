/**
 * Patients service — CRUD, search, soft-delete, and visit history.
 * Tenant-scoped via `withTenant` (patients table has RLS).
 */
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import { patients, appointments, services, users } from "@/lib/db/schema";
import { ServiceError } from "./errors";

export interface PatientRow {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  dob: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface PatientInput {
  fullName: string;
  phone?: string;
  email?: string;
  dob?: string;
  notes?: string;
}

export async function listPatients(
  tenantId: string,
  opts: { q?: string } = {},
): Promise<PatientRow[]> {
  return withTenant(tenantId, async (tx) => {
    const base = and(eq(patients.tenantId, tenantId), isNull(patients.deletedAt));
    const where = opts.q
      ? and(
          base,
          or(
            ilike(patients.fullName, `%${opts.q}%`),
            ilike(patients.phone, `%${opts.q}%`),
            ilike(patients.email, `%${opts.q}%`),
          ),
        )
      : base;
    return tx
      .select({
        id: patients.id,
        fullName: patients.fullName,
        phone: patients.phone,
        email: patients.email,
        dob: patients.dob,
        notes: patients.notes,
        createdAt: patients.createdAt,
      })
      .from(patients)
      .where(where)
      .orderBy(desc(patients.createdAt));
  });
}

export async function getPatient(tenantId: string, id: string): Promise<PatientRow | null> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({
        id: patients.id,
        fullName: patients.fullName,
        phone: patients.phone,
        email: patients.email,
        dob: patients.dob,
        notes: patients.notes,
        createdAt: patients.createdAt,
      })
      .from(patients)
      .where(and(eq(patients.tenantId, tenantId), eq(patients.id, id), isNull(patients.deletedAt)))
      .limit(1);
    return row ?? null;
  });
}

export async function createPatient(tenantId: string, input: PatientInput): Promise<{ id: string }> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(patients)
      .values({
        tenantId,
        fullName: input.fullName,
        phone: input.phone || null,
        email: input.email || null,
        dob: input.dob || null,
        notes: input.notes || null,
      })
      .returning({ id: patients.id });
    return row;
  });
}

export async function updatePatient(
  tenantId: string,
  input: PatientInput & { id: string },
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const res = await tx
      .update(patients)
      .set({
        fullName: input.fullName,
        phone: input.phone || null,
        email: input.email || null,
        dob: input.dob || null,
        notes: input.notes || null,
        updatedAt: new Date(),
      })
      .where(and(eq(patients.tenantId, tenantId), eq(patients.id, input.id)))
      .returning({ id: patients.id });
    if (res.length === 0) throw new ServiceError("NOT_FOUND", "Pasien tidak ditemukan.");
  });
}

export async function softDeletePatient(tenantId: string, id: string): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx
      .update(patients)
      .set({ deletedAt: new Date() })
      .where(and(eq(patients.tenantId, tenantId), eq(patients.id, id)));
  });
}

export interface PatientVisit {
  appointmentId: string;
  startAt: Date;
  status: string;
  serviceName: string;
  doctorName: string;
}

export async function getPatientVisits(
  tenantId: string,
  patientId: string,
): Promise<PatientVisit[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        appointmentId: appointments.id,
        startAt: appointments.startAt,
        status: appointments.status,
        serviceName: services.name,
        doctorId: appointments.doctorId,
      })
      .from(appointments)
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.patientId, patientId)))
      .orderBy(desc(appointments.startAt))
      .limit(50);

    const doctorIds = [...new Set(rows.map((r) => r.doctorId))];
    const doctors =
      doctorIds.length > 0
        ? await db.select({ id: users.id, name: users.name }).from(users)
        : [];
    const nameById = new Map(doctors.map((d) => [d.id, d.name]));

    return rows.map((r) => ({
      appointmentId: r.appointmentId,
      startAt: r.startAt,
      status: r.status,
      serviceName: r.serviceName,
      doctorName: nameById.get(r.doctorId) ?? "—",
    }));
  });
}
