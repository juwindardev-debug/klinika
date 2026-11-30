"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { serviceSchema, serviceUpdateSchema } from "@/lib/validators/operations";
import {
  createService,
  updateService,
  setServiceActive,
} from "@/lib/services/catalog";
import { ServiceError } from "@/lib/services/errors";
import type { ActionResult } from "./types";

export async function createServiceAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("service:manage");
  const parsed = serviceSchema.safeParse({
    name: formData.get("name"),
    durationMin: formData.get("durationMin"),
    priceCents: Math.round(Number(formData.get("price")) * 100), // input in Rupiah
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await createService(session.user.tenantId!, parsed.data);
    revalidatePath("/app/services");
    return { success: "Layanan ditambahkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function updateServiceAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("service:manage");
  const parsed = serviceUpdateSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    durationMin: formData.get("durationMin"),
    priceCents: Math.round(Number(formData.get("price")) * 100),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  try {
    await updateService(session.user.tenantId!, parsed.data);
    revalidatePath("/app/services");
    return { success: "Layanan diperbarui." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function toggleServiceAction(formData: FormData): Promise<void> {
  const session = await requirePermission("service:manage");
  const id = String(formData.get("id"));
  const isActive = formData.get("isActive") === "true";
  await setServiceActive(session.user.tenantId!, id, isActive);
  revalidatePath("/app/services");
}
