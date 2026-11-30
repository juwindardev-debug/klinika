"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { scheduleSchema, dayOffSchema } from "@/lib/validators/operations";
import {
  createSchedule,
  deleteSchedule,
  createDayOff,
  deleteDayOff,
} from "@/lib/services/catalog";
import { ServiceError } from "@/lib/services/errors";
import type { ActionResult } from "./types";

export async function createScheduleAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("schedule:manage");
  const parsed = scheduleSchema.safeParse({
    doctorId: formData.get("doctorId"),
    weekday: formData.get("weekday"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    slotMinutes: formData.get("slotMinutes") ?? 30,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await createSchedule(session.user.tenantId!, parsed.data);
    revalidatePath("/app/schedules");
    return { success: "Jadwal ditambahkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function deleteScheduleAction(formData: FormData): Promise<void> {
  const session = await requirePermission("schedule:manage");
  await deleteSchedule(session.user.tenantId!, String(formData.get("id")));
  revalidatePath("/app/schedules");
}

export async function createDayOffAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("schedule:manage");
  const parsed = dayOffSchema.safeParse({
    doctorId: formData.get("doctorId"),
    date: formData.get("date"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await createDayOff(session.user.tenantId!, parsed.data);
    revalidatePath("/app/schedules");
    return { success: "Hari libur ditambahkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function deleteDayOffAction(formData: FormData): Promise<void> {
  const session = await requirePermission("schedule:manage");
  await deleteDayOff(session.user.tenantId!, String(formData.get("id")));
  revalidatePath("/app/schedules");
}
