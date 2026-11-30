"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, requireStaffSession } from "@/lib/auth/session";
import { markAllRead } from "@/lib/services/notifications";
import { processDueReminders } from "@/lib/services/reminders";
import { logAudit } from "@/lib/services/audit";
import type { ActionResult } from "./types";

export async function markAllReadAction(): Promise<void> {
  const session = await requireStaffSession();
  if (!session.user.tenantId) return;
  await markAllRead(session.user.tenantId, session.user.id);
  revalidatePath("/app/notifications");
  revalidatePath("/app");
}

/** Demo: run the reminder worker for the current tenant (in production this
 * runs via the secured cron endpoint). */
export async function runRemindersAction(
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointment:manage");
  const res = await processDueReminders(new Date(), session.user.tenantId!);
  await logAudit({
    tenantId: session.user.tenantId!,
    actorId: session.user.id,
    action: "reminders.run",
    entityType: "notification_job",
    metadata: { ...res },
  });
  revalidatePath("/app/notifications");
  return {
    success: `Reminder diproses: ${res.processed} · terkirim ${res.sent} · dibatalkan ${res.cancelled}.`,
  };
}
