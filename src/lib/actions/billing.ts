"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { subscribe, payInvoiceMock } from "@/lib/services/billing";
import { ServiceError } from "@/lib/services/errors";
import { logAudit } from "@/lib/services/audit";
import type { ActionResult } from "./types";

export type PlanResult =
  | { error?: string; success?: string; invoiceId?: string }
  | undefined;

export async function changePlanAction(
  _prev: PlanResult,
  formData: FormData,
): Promise<PlanResult> {
  const session = await requirePermission("billing:manage");
  const planCode = String(formData.get("planCode") ?? "");
  if (!["free", "pro", "clinic"].includes(planCode)) {
    return { error: "Paket tidak valid." };
  }
  try {
    const res = await subscribe(session.user.tenantId!, planCode);
    await logAudit({
      tenantId: session.user.tenantId!,
      actorId: session.user.id,
      action: "billing.plan_selected",
      entityType: "subscription",
      metadata: { plan: planCode, invoiceId: res.invoiceId ?? null },
    });
    revalidatePath("/app/billing");
    return res.invoiceId
      ? { success: "Invoice dibuat. Selesaikan pembayaran untuk mengaktifkan paket.", invoiceId: res.invoiceId }
      : { success: "Paket diperbarui." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}

export async function payInvoiceAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("billing:manage");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const secret = process.env.WEBHOOK_SECRET ?? "";
  const base = process.env.AUTH_URL ?? "http://localhost:3000";

  try {
    const { body, signature } = await payInvoiceMock(session.user.tenantId!, invoiceId, secret);
    // Deliver the signed event to our own webhook endpoint (verifies signature,
    // then activates the subscription). Demonstrates a real webhook round-trip.
    const res = await fetch(`${base}/api/webhooks/mock`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-mock-signature": signature },
      body,
    });
    if (!res.ok) {
      return { error: "Pembayaran tercatat tetapi webhook gagal diproses." };
    }
    revalidatePath("/app/billing");
    return { success: "Pembayaran berhasil. Paket diaktifkan." };
  } catch (err) {
    if (err instanceof ServiceError) return { error: err.message };
    throw err;
  }
}
