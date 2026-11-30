"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import {
  appointmentCreateSchema,
  appointmentStatusSchema,
  appointmentRescheduleSchema,
  noteSchema,
} from "@/lib/validators/operations";
import {
  createAppointment,
  updateAppointmentStatus,
  rescheduleAppointment,
  addNote,
} from "@/lib/services/appointments";
import { ServiceError } from "@/lib/services/errors";
import type { ActionResult } from "./types";

export async function createAppointmentAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointment:manage");
  const parsed = appointmentCreateSchema.safeParse({
    patientId: formData.get("patientId"),
    doctorId: formData.get("doctorId"),
    serviceId: formData.get("serviceId"),
    date: formData.get("date"),
    time: formData.get("time"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await createAppointment(session.user.tenantId!, parsed.data, session.user.id);
    revalidatePath("/app/appointments");
    return { success: "Appointment dibuat." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function updateAppointmentStatusAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointment:manage");
  const parsed = appointmentStatusSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    status: formData.get("status"),
    cancelReason: formData.get("cancelReason") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await updateAppointmentStatus(session.user.tenantId!, parsed.data);
    revalidatePath("/app/appointments");
    return { success: "Status diperbarui." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function rescheduleAppointmentAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("appointment:manage");
  const parsed = appointmentRescheduleSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    date: formData.get("date"),
    time: formData.get("time"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await rescheduleAppointment(session.user.tenantId!, parsed.data);
    revalidatePath("/app/appointments");
    return { success: "Appointment dijadwal ulang." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function addNoteAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("note:manage");
  const parsed = noteSchema.safeParse({
    appointmentId: formData.get("appointmentId"),
    content: formData.get("content"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await addNote(session.user.tenantId!, parsed.data, session.user.id);
    revalidatePath("/app/appointments");
    return { success: "Catatan ditambahkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}
