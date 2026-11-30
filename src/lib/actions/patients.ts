"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { patientSchema, patientUpdateSchema } from "@/lib/validators/operations";
import {
  createPatient,
  updatePatient,
  softDeletePatient,
} from "@/lib/services/patients";
import { ServiceError } from "@/lib/services/errors";
import { logAudit } from "@/lib/services/audit";
import type { ActionResult } from "./types";

export async function createPatientAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("patient:manage");
  const parsed = patientSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    dob: formData.get("dob") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    const created = await createPatient(session.user.tenantId!, parsed.data);
    await logAudit({
      tenantId: session.user.tenantId!,
      actorId: session.user.id,
      action: "patient.created",
      entityType: "patient",
      entityId: created.id,
      metadata: { name: parsed.data.fullName },
    });
    revalidatePath("/app/patients");
    return { success: "Pasien ditambahkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function updatePatientAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("patient:manage");
  const parsed = patientUpdateSchema.safeParse({
    id: formData.get("id"),
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    dob: formData.get("dob") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await updatePatient(session.user.tenantId!, parsed.data);
    await logAudit({
      tenantId: session.user.tenantId!,
      actorId: session.user.id,
      action: "patient.updated",
      entityType: "patient",
      entityId: parsed.data.id,
    });
    revalidatePath(`/app/patients/${parsed.data.id}`);
    revalidatePath("/app/patients");
    return { success: "Data pasien diperbarui." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function deletePatientAction(formData: FormData): Promise<void> {
  const session = await requirePermission("patient:manage");
  const id = String(formData.get("id"));
  await softDeletePatient(session.user.tenantId!, id);
  await logAudit({
    tenantId: session.user.tenantId!,
    actorId: session.user.id,
    action: "patient.deleted",
    entityType: "patient",
    entityId: id,
  });
  revalidatePath("/app/patients");
  redirect("/app/patients");
}
