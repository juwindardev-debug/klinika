/**
 * Appointments service — scheduling, availability, lifecycle, notes.
 *
 * All queries are tenant-scoped via `withTenant` (RLS on appointments/services/
 * patients/medical_notes). Anti-double-booking is enforced BOTH by an
 * application-level overlap check AND by a Postgres EXCLUDE constraint
 * (migration 0001), which is the ultimate source of truth.
 */
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import {
  appointments,
  services,
  patients,
  doctorSchedules,
  doctorDaysOff,
  medicalNotes,
  notificationJobs,
  users,
} from "@/lib/db/schema";
import { ServiceError } from "./errors";
import { canTransition, isTerminal, type AppointmentStatus } from "@/lib/domain/appointment-status";
import { generateSlots, type BusyInterval, type ScheduleWindow } from "@/lib/domain/slots";
import { enqueueEventTx } from "./webhook-dispatch";
import {
  buildJakartaInstant,
  dayRangeJakarta,
  formatTimeHM,
  jakartaWeekday,
  timeToString,
} from "@/lib/utils/format";

/** "HH:mm" for a Date in Asia/Jakarta. */
function hmInJakarta(d: Date): string {
  return formatTimeHM(d);
}

export interface AppointmentRow {
  id: string;
  startAt: Date;
  endAt: Date;
  status: AppointmentStatus;
  source: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  serviceId: string;
  serviceName: string;
}

async function doctorNameMap(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/* --------------------------------- queries --------------------------------- */

export async function listAppointmentsByDate(
  tenantId: string,
  dateStr: string,
  opts: { doctorId?: string } = {},
): Promise<AppointmentRow[]> {
  const [start, end] = dayRangeJakarta(dateStr);
  return withTenant(tenantId, async (tx) => {
    const conds = [
      eq(appointments.tenantId, tenantId),
      gte(appointments.startAt, start),
      lt(appointments.startAt, end),
    ];
    if (opts.doctorId) conds.push(eq(appointments.doctorId, opts.doctorId));

    const rows = await tx
      .select({
        id: appointments.id,
        startAt: appointments.startAt,
        endAt: appointments.endAt,
        status: appointments.status,
        source: appointments.source,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        doctorId: appointments.doctorId,
        serviceId: appointments.serviceId,
        serviceName: services.name,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(and(...conds))
      .orderBy(appointments.startAt);

    const names = await doctorNameMap(rows.map((r) => r.doctorId));
    return rows.map((r) => ({ ...r, doctorName: names.get(r.doctorId) ?? "—" }));
  });
}

export async function getAppointment(tenantId: string, id: string): Promise<AppointmentRow | null> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({
        id: appointments.id,
        startAt: appointments.startAt,
        endAt: appointments.endAt,
        status: appointments.status,
        source: appointments.source,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        doctorId: appointments.doctorId,
        serviceId: appointments.serviceId,
        serviceName: services.name,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, id)))
      .limit(1);
    if (!row) return null;
    const names = await doctorNameMap([row.doctorId]);
    return { ...row, doctorName: names.get(row.doctorId) ?? "—" };
  });
}

/* ------------------------------ availability ------------------------------- */

export interface SlotOption {
  time: string; // "HH:mm"
  available: boolean;
}

async function busyIntervals(
  tx: Parameters<Parameters<typeof withTenant>[1]>[0],
  tenantId: string,
  doctorId: string,
  dateStr: string,
): Promise<BusyInterval[]> {
  const [start, end] = dayRangeJakarta(dateStr);
  const rows = await tx
    .select({ startAt: appointments.startAt, endAt: appointments.endAt })
    .from(appointments)
    .where(
      and(
        eq(appointments.tenantId, tenantId),
        eq(appointments.doctorId, doctorId),
        gte(appointments.startAt, start),
        lt(appointments.startAt, end),
        sql`${appointments.status} NOT IN ('cancelled','no_show')`,
      ),
    );
  return rows.map((r) => ({ start: r.startAt, end: r.endAt }));
}

/** Compute bookable slots for a doctor/service on a date. */
export async function getAvailableSlots(
  tenantId: string,
  input: { doctorId: string; serviceId: string; date: string },
): Promise<SlotOption[]> {
  const service = await getServiceDuration(tenantId, input.serviceId);
  if (!service) throw new ServiceError("NOT_FOUND", "Layanan tidak ditemukan.");

  const weekday = jakartaWeekday(input.date);

  return withTenant(tenantId, async (tx) => {
    // Day off?
    const [off] = await tx
      .select({ id: doctorDaysOff.id })
      .from(doctorDaysOff)
      .where(
        and(
          eq(doctorDaysOff.tenantId, tenantId),
          eq(doctorDaysOff.doctorId, input.doctorId),
          eq(doctorDaysOff.date, input.date),
        ),
      )
      .limit(1);
    if (off) return [];

    const schedRows = await tx
      .select({
        weekday: doctorSchedules.weekday,
        startTime: doctorSchedules.startTime,
        endTime: doctorSchedules.endTime,
        slotMinutes: doctorSchedules.slotMinutes,
      })
      .from(doctorSchedules)
      .where(
        and(
          eq(doctorSchedules.tenantId, tenantId),
          eq(doctorSchedules.doctorId, input.doctorId),
          eq(doctorSchedules.weekday, weekday),
          eq(doctorSchedules.isActive, true),
        ),
      );

    const windows: ScheduleWindow[] = schedRows.map((s) => ({
      weekday: s.weekday,
      startTime: timeToString(s.startTime),
      endTime: timeToString(s.endTime),
      slotMinutes: s.slotMinutes,
    }));
    if (windows.length === 0) return [];

    const busy = await busyIntervals(tx, tenantId, input.doctorId, input.date);
    const slots = generateSlots({
      dateStr: input.date,
      windows,
      durationMin: service.durationMin,
      busy,
    });
    return slots.map((s) => ({
      time: new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(s.start),
      available: s.available,
    }));
  });
}

async function getServiceDuration(tenantId: string, serviceId: string) {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({ id: services.id, durationMin: services.durationMin })
      .from(services)
      .where(and(eq(services.tenantId, tenantId), eq(services.id, serviceId), eq(services.isActive, true)))
      .limit(1);
    return row ?? null;
  });
}

/* --------------------------------- mutation -------------------------------- */

function isExclusionViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23P01" || e?.cause?.code === "23P01";
}

export async function createAppointment(
  tenantId: string,
  input: { patientId: string; doctorId: string; serviceId: string; date: string; time: string },
  createdBy: string | null,
): Promise<{ id: string }> {
  // Enforce the plan's monthly appointment quota.
  const { assertCanCreateAppointment } = await import("./billing");
  await assertCanCreateAppointment(tenantId);

  const service = await getServiceDuration(tenantId, input.serviceId);
  if (!service) throw new ServiceError("NOT_FOUND", "Layanan tidak aktif/tidak ditemukan.");

  const startAt = buildJakartaInstant(input.date, input.time);
  const endAt = new Date(startAt.getTime() + service.durationMin * 60000);

  // Validate the doctor is available that day and the slot is within hours.
  await assertSlotBookable(tenantId, input.doctorId, input.date, startAt, endAt);

  try {
    return await withTenant(tenantId, async (tx) => {
      const [row] = await tx
        .insert(appointments)
        .values({
          tenantId,
          patientId: input.patientId,
          doctorId: input.doctorId,
          serviceId: input.serviceId,
          startAt,
          endAt,
          status: "booked",
          source: createdBy ? "staff" : "public",
          createdBy,
        })
        .returning({ id: appointments.id });

      // Schedule the H-1 reminder (idempotent via unique(type, appointmentId)).
      const reminderAt = new Date(startAt.getTime() - 24 * 3600 * 1000);
      await tx
        .insert(notificationJobs)
        .values({
          tenantId,
          appointmentId: row.id,
          type: "reminder_h1",
          channel: "inapp",
          status: "pending",
          scheduledAt: reminderAt,
        })
        .onConflictDoNothing();

      // Emit an outgoing webhook event (delivered asynchronously).
      await enqueueEventTx(tx, tenantId, "appointment.created", {
        appointmentId: row.id,
        patientId: input.patientId,
        doctorId: input.doctorId,
        serviceId: input.serviceId,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      });

      return row;
    });
  } catch (err) {
    if (isExclusionViolation(err)) {
      throw new ServiceError("SLOT_TAKEN", "Slot waktu ini sudah terisi. Pilih waktu lain.");
    }
    throw err;
  }
}

async function assertSlotBookable(
  tenantId: string,
  doctorId: string,
  date: string,
  startAt: Date,
  endAt: Date,
): Promise<void> {
  const weekday = jakartaWeekday(date);
  await withTenant(tenantId, async (tx) => {
    const [off] = await tx
      .select({ id: doctorDaysOff.id })
      .from(doctorDaysOff)
      .where(
        and(
          eq(doctorDaysOff.tenantId, tenantId),
          eq(doctorDaysOff.doctorId, doctorId),
          eq(doctorDaysOff.date, date),
        ),
      )
      .limit(1);
    if (off) throw new ServiceError("DOCTOR_OFF", "Dokter tidak praktik pada tanggal ini.");

    const windows = await tx
      .select({
        startTime: doctorSchedules.startTime,
        endTime: doctorSchedules.endTime,
      })
      .from(doctorSchedules)
      .where(
        and(
          eq(doctorSchedules.tenantId, tenantId),
          eq(doctorSchedules.doctorId, doctorId),
          eq(doctorSchedules.weekday, weekday),
          eq(doctorSchedules.isActive, true),
        ),
      );
    if (windows.length === 0) {
      throw new ServiceError("NO_SCHEDULE", "Dokter tidak memiliki jadwal pada hari ini.");
    }

    // The requested interval must fit entirely within at least one working window.
    const toMin = (t: string) => {
      const [h, m] = timeToString(t).split(":").map(Number);
      return h * 60 + m;
    };
    const startMin = toMin(hmInJakarta(startAt));
    const endMin = toMin(hmInJakarta(endAt));
    const withinWindow = windows.some(
      (w) => startMin >= toMin(w.startTime) && endMin <= toMin(w.endTime),
    );
    if (!withinWindow) {
      throw new ServiceError("OUTSIDE_HOURS", "Waktu di luar jam praktik dokter.");
    }

    const busy = await busyIntervals(tx, tenantId, doctorId, date);
    const clash = busy.some((b) => startAt < b.end && b.start < endAt);
    if (clash) throw new ServiceError("SLOT_TAKEN", "Slot waktu ini sudah terisi. Pilih waktu lain.");
  });
}

export async function updateAppointmentStatus(
  tenantId: string,
  input: { appointmentId: string; status: AppointmentStatus; cancelReason?: string },
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const [current] = await tx
      .select({ status: appointments.status })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)))
      .limit(1);
    if (!current) throw new ServiceError("NOT_FOUND", "Appointment tidak ditemukan.");

    if (!canTransition(current.status, input.status)) {
      throw new ServiceError(
        "INVALID_TRANSITION",
        `Tidak bisa mengubah status dari "${current.status}" ke "${input.status}".`,
      );
    }

    await tx
      .update(appointments)
      .set({
        status: input.status,
        cancelReason:
          input.status === "cancelled" ? input.cancelReason || null : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)));

    if (input.status === "completed") {
      await enqueueEventTx(tx, tenantId, "appointment.completed", {
        appointmentId: input.appointmentId,
      });
    }
  });
}

export async function rescheduleAppointment(
  tenantId: string,
  input: { appointmentId: string; date: string; time: string },
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const [appt] = await tx
      .select({
        status: appointments.status,
        doctorId: appointments.doctorId,
        serviceId: appointments.serviceId,
      })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)))
      .limit(1);
    if (!appt) throw new ServiceError("NOT_FOUND", "Appointment tidak ditemukan.");
    if (isTerminal(appt.status)) {
      throw new ServiceError("TERMINAL", "Appointment yang sudah selesai tidak dapat dijadwal ulang.");
    }
  });

  // Re-validate availability then update (outside the previous tx).
  const appt = await withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({ doctorId: appointments.doctorId, serviceId: appointments.serviceId })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)))
      .limit(1);
    return row;
  });
  if (!appt) throw new ServiceError("NOT_FOUND", "Appointment tidak ditemukan.");

  const service = await getServiceDuration(tenantId, appt.serviceId);
  const durationMin = service?.durationMin ?? 30;
  const startAt = buildJakartaInstant(input.date, input.time);
  const endAt = new Date(startAt.getTime() + durationMin * 60000);

  await assertSlotBookable(tenantId, appt.doctorId, input.date, startAt, endAt);

  try {
    await withTenant(tenantId, async (tx) => {
      await tx
        .update(appointments)
        .set({ startAt, endAt, updatedAt: new Date() })
        .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)));
      // Move the pending H-1 reminder to the new time.
      const reminderAt = new Date(startAt.getTime() - 24 * 3600 * 1000);
      await tx
        .update(notificationJobs)
        .set({ scheduledAt: reminderAt, status: "pending", sentAt: null })
        .where(
          and(
            eq(notificationJobs.tenantId, tenantId),
            eq(notificationJobs.appointmentId, input.appointmentId),
            eq(notificationJobs.type, "reminder_h1"),
          ),
        );
    });
  } catch (err) {
    if (isExclusionViolation(err)) {
      throw new ServiceError("SLOT_TAKEN", "Slot waktu ini sudah terisi. Pilih waktu lain.");
    }
    throw err;
  }
}

/* ----------------------------------- notes --------------------------------- */

export interface NoteRow {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

export async function listNotes(tenantId: string, appointmentId: string): Promise<NoteRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: medicalNotes.id,
        content: medicalNotes.content,
        authorId: medicalNotes.authorId,
        createdAt: medicalNotes.createdAt,
      })
      .from(medicalNotes)
      .where(and(eq(medicalNotes.tenantId, tenantId), eq(medicalNotes.appointmentId, appointmentId)))
      .orderBy(medicalNotes.createdAt);
    const names = await doctorNameMap(rows.map((r) => r.authorId));
    return rows.map((r) => ({ ...r, authorName: names.get(r.authorId) ?? "—" }));
  });
}

/**
 * Batch variant: fetch notes for MANY appointments in one round-trip.
 * Returns a map appointmentId -> notes (avoids an N+1 per appointment).
 */
export async function listNotesForAppointments(
  tenantId: string,
  appointmentIds: string[],
): Promise<Map<string, NoteRow[]>> {
  const map = new Map<string, NoteRow[]>();
  if (appointmentIds.length === 0) return map;
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: medicalNotes.id,
        appointmentId: medicalNotes.appointmentId,
        content: medicalNotes.content,
        authorId: medicalNotes.authorId,
        createdAt: medicalNotes.createdAt,
      })
      .from(medicalNotes)
      .where(
        and(
          eq(medicalNotes.tenantId, tenantId),
          inArray(medicalNotes.appointmentId, appointmentIds),
        ),
      )
      .orderBy(medicalNotes.createdAt);
    const names = await doctorNameMap(rows.map((r) => r.authorId));
    for (const r of rows) {
      const list = map.get(r.appointmentId) ?? [];
      list.push({
        id: r.id,
        content: r.content,
        authorId: r.authorId,
        authorName: names.get(r.authorId) ?? "—",
        createdAt: r.createdAt,
      });
      map.set(r.appointmentId, list);
    }
    return map;
  });
}

export async function addNote(
  tenantId: string,
  input: { appointmentId: string; content: string },
  authorId: string,
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const [appt] = await tx
      .select({ patientId: appointments.patientId })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.id, input.appointmentId)))
      .limit(1);
    if (!appt) throw new ServiceError("NOT_FOUND", "Appointment tidak ditemukan.");
    await tx.insert(medicalNotes).values({
      tenantId,
      appointmentId: input.appointmentId,
      patientId: appt.patientId,
      authorId,
      content: input.content,
    });
  });
}
