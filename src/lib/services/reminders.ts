/**
 * Reminder processor — the "background worker" behind the cron trigger.
 *
 * Picks due `notification_jobs` (type=reminder_h1, status=pending) across all
 * tenants, and for each:
 *   - if the appointment is still booked/confirmed and in the future →
 *     create in-app notifications for the clinic's active staff and mark the
 *     job `sent`;
 *   - if the appointment was cancelled/no-show or is in the past → mark
 *     `cancelled`.
 *
 * Idempotent: a job is only acted on while `pending`, and status is flipped
 * atomically, so overlapping/duplicate cron runs never double-send.
 */
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import {
  notificationJobs,
  appointments,
  patients,
  services,
  memberships,
  notifications,
} from "@/lib/db/schema";
import { formatTimeHM, formatDateShort } from "@/lib/utils/format";

export interface ReminderRunResult {
  processed: number;
  sent: number;
  cancelled: number;
  failed: number;
}

type JobOutcome = "sent" | "cancelled" | "skipped";

export async function processDueReminders(
  now = new Date(),
  tenantId?: string,
): Promise<ReminderRunResult> {
  // Platform-level scan across tenants (cron worker). Bounded batch.
  // When `tenantId` is given (in-app demo run), scope to that tenant only.
  const conds = [
    eq(notificationJobs.type, "reminder_h1"),
    eq(notificationJobs.status, "pending"),
    lte(notificationJobs.scheduledAt, now),
  ];
  if (tenantId) conds.push(eq(notificationJobs.tenantId, tenantId));

  const due = await db
    .select()
    .from(notificationJobs)
    .where(and(...conds))
    .limit(200);

  let sent = 0;
  let cancelled = 0;
  let failed = 0;

  for (const job of due) {
    try {
      const outcome = await withTenant(job.tenantId, async (tx): Promise<JobOutcome> => {
        // Re-check status inside the transaction (idempotency).
        const [fresh] = await tx
          .select({ status: notificationJobs.status, attempts: notificationJobs.attempts })
          .from(notificationJobs)
          .where(
            and(eq(notificationJobs.tenantId, job.tenantId), eq(notificationJobs.id, job.id)),
          )
          .limit(1);
        if (!fresh || fresh.status !== "pending") return "skipped";

        const markJob = (status: "sent" | "cancelled" | "failed") =>
          tx
            .update(notificationJobs)
            .set({
              status,
              attempts: fresh.attempts + 1,
              sentAt: status === "sent" ? now : null,
            })
            .where(
              and(eq(notificationJobs.tenantId, job.tenantId), eq(notificationJobs.id, job.id)),
            );

        if (!job.appointmentId) {
          await markJob("cancelled");
          return "cancelled";
        }

        const [appt] = await tx
          .select({
            status: appointments.status,
            startAt: appointments.startAt,
            patientName: patients.fullName,
            serviceName: services.name,
          })
          .from(appointments)
          .innerJoin(patients, eq(appointments.patientId, patients.id))
          .innerJoin(services, eq(appointments.serviceId, services.id))
          .where(
            and(eq(appointments.tenantId, job.tenantId), eq(appointments.id, job.appointmentId)),
          )
          .limit(1);

        const active = appt && (appt.status === "booked" || appt.status === "confirmed");
        if (!appt || !active || appt.startAt <= now) {
          await markJob("cancelled");
          return "cancelled";
        }

        // Notify all active staff of the clinic.
        const staff = await tx
          .select({ userId: memberships.userId })
          .from(memberships)
          .where(and(eq(memberships.tenantId, job.tenantId), eq(memberships.status, "active")));

        if (staff.length > 0) {
          const body = `Pengingat: ${appt.patientName} — ${appt.serviceName} pada ${formatDateShort(
            appt.startAt,
          )} ${formatTimeHM(appt.startAt)}.`;
          await tx.insert(notifications).values(
            staff.map((s) => ({
              tenantId: job.tenantId,
              userId: s.userId,
              title: "Pengingat appointment H-1",
              body,
            })),
          );
        }

        await markJob("sent");
        return "sent";
      });

      if (outcome === "sent") sent += 1;
      else if (outcome === "cancelled") cancelled += 1;
    } catch (err) {
      failed += 1;
      // Best-effort: mark failed (outside tenant tx).
      try {
        await db
          .update(notificationJobs)
          .set({ status: "failed", lastError: String(err).slice(0, 500) })
          .where(eq(notificationJobs.id, job.id));
      } catch {
        // ignore
      }
    }
  }

  return { processed: due.length, sent, cancelled, failed };
}
