/**
 * Catalog service — clinic services, doctor working schedules, and days off.
 * All reads/writes are tenant-scoped via `withTenant` (RLS-enforced).
 */
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import {
  services,
  doctorSchedules,
  doctorDaysOff,
  memberships,
  users,
} from "@/lib/db/schema";
import { ServiceError } from "./errors";

/* ---------------------------------- doctors -------------------------------- */

export interface Doctor {
  id: string;
  name: string;
  email: string;
}

/** Staff members with role=doctor in the tenant. */
export async function listDoctors(tenantId: string): Promise<Doctor[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({ id: memberships.userId })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.role, "doctor")));
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return [];
    const staff = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(inArray(users.id, ids));
    return staff;
  });
}

/* --------------------------------- services -------------------------------- */

export interface ServiceRow {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
  isActive: boolean;
}

export async function listServices(
  tenantId: string,
  opts: { activeOnly?: boolean } = {},
): Promise<ServiceRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = opts.activeOnly
      ? and(eq(services.tenantId, tenantId), eq(services.isActive, true))
      : eq(services.tenantId, tenantId);
    const rows = await tx
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
        isActive: services.isActive,
      })
      .from(services)
      .where(where)
      .orderBy(services.name);
    return rows;
  });
}

export async function getService(tenantId: string, id: string): Promise<ServiceRow | null> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
        isActive: services.isActive,
      })
      .from(services)
      .where(and(eq(services.tenantId, tenantId), eq(services.id, id)))
      .limit(1);
    return row ?? null;
  });
}

export async function createService(
  tenantId: string,
  input: { name: string; durationMin: number; priceCents: number; isActive?: boolean },
): Promise<{ id: string }> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(services)
      .values({
        tenantId,
        name: input.name,
        durationMin: input.durationMin,
        priceCents: input.priceCents,
        isActive: input.isActive ?? true,
      })
      .returning({ id: services.id });
    return row;
  });
}

export async function updateService(
  tenantId: string,
  input: { id: string; name: string; durationMin: number; priceCents: number; isActive?: boolean },
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const res = await tx
      .update(services)
      .set({
        name: input.name,
        durationMin: input.durationMin,
        priceCents: input.priceCents,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(and(eq(services.tenantId, tenantId), eq(services.id, input.id)))
      .returning({ id: services.id });
    if (res.length === 0) throw new ServiceError("NOT_FOUND", "Layanan tidak ditemukan.");
  });
}

export async function setServiceActive(
  tenantId: string,
  id: string,
  isActive: boolean,
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const res = await tx
      .update(services)
      .set({ isActive, updatedAt: new Date() })
      .where(and(eq(services.tenantId, tenantId), eq(services.id, id)))
      .returning({ id: services.id });
    if (res.length === 0) throw new ServiceError("NOT_FOUND", "Layanan tidak ditemukan.");
  });
}

/* --------------------------------- schedules ------------------------------- */

export interface ScheduleRow {
  id: string;
  doctorId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export async function listSchedules(tenantId: string, doctorId?: string): Promise<ScheduleRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = doctorId
      ? and(eq(doctorSchedules.tenantId, tenantId), eq(doctorSchedules.doctorId, doctorId))
      : eq(doctorSchedules.tenantId, tenantId);
    const rows = await tx
      .select({
        id: doctorSchedules.id,
        doctorId: doctorSchedules.doctorId,
        weekday: doctorSchedules.weekday,
        startTime: doctorSchedules.startTime,
        endTime: doctorSchedules.endTime,
        slotMinutes: doctorSchedules.slotMinutes,
      })
      .from(doctorSchedules)
      .where(where)
      .orderBy(doctorSchedules.weekday, doctorSchedules.startTime);
    return rows;
  });
}

export async function createSchedule(
  tenantId: string,
  input: { doctorId: string; weekday: number; startTime: string; endTime: string; slotMinutes: number },
): Promise<{ id: string }> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(doctorSchedules)
      .values({
        tenantId,
        doctorId: input.doctorId,
        weekday: input.weekday,
        startTime: `${input.startTime}:00`,
        endTime: `${input.endTime}:00`,
        slotMinutes: input.slotMinutes,
      })
      .returning({ id: doctorSchedules.id });
    return row;
  });
}

export async function deleteSchedule(tenantId: string, id: string): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx
      .delete(doctorSchedules)
      .where(and(eq(doctorSchedules.tenantId, tenantId), eq(doctorSchedules.id, id)));
  });
}

/* ---------------------------------- days off ------------------------------- */

export interface DayOffRow {
  id: string;
  doctorId: string;
  date: string;
  reason: string | null;
}

export async function listDaysOff(tenantId: string, doctorId?: string): Promise<DayOffRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = doctorId
      ? and(eq(doctorDaysOff.tenantId, tenantId), eq(doctorDaysOff.doctorId, doctorId))
      : eq(doctorDaysOff.tenantId, tenantId);
    const rows = await tx
      .select({
        id: doctorDaysOff.id,
        doctorId: doctorDaysOff.doctorId,
        date: doctorDaysOff.date,
        reason: doctorDaysOff.reason,
      })
      .from(doctorDaysOff)
      .where(where)
      .orderBy(doctorDaysOff.date);
    return rows;
  });
}

export async function createDayOff(
  tenantId: string,
  input: { doctorId: string; date: string; reason?: string },
): Promise<{ id: string }> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(doctorDaysOff)
      .values({
        tenantId,
        doctorId: input.doctorId,
        date: input.date,
        reason: input.reason || null,
      })
      .returning({ id: doctorDaysOff.id });
    return row;
  });
}

export async function deleteDayOff(tenantId: string, id: string): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx
      .delete(doctorDaysOff)
      .where(and(eq(doctorDaysOff.tenantId, tenantId), eq(doctorDaysOff.id, id)));
  });
}
