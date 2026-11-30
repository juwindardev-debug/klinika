"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import {
  createApiKey,
  revokeApiKey,
  API_SCOPES,
  type ApiScope,
} from "@/lib/services/api-keys";
import {
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  deliverDueDeliveries,
  WEBHOOK_EVENTS,
} from "@/lib/services/webhook-dispatch";
import { logAudit } from "@/lib/services/audit";
import type { ActionResult } from "./types";

export type KeyResult = { error?: string; success?: string; rawKey?: string } | undefined;
export type HookResult = { error?: string; success?: string; secret?: string } | undefined;

export async function createApiKeyAction(
  _prev: KeyResult,
  formData: FormData,
): Promise<KeyResult> {
  const session = await requirePermission("apikey:manage");
  const name = String(formData.get("name") ?? "").trim();
  const scopes = formData.getAll("scopes").map(String).filter((s) => (API_SCOPES as readonly string[]).includes(s)) as ApiScope[];
  if (name.length < 2) return { error: "Nama minimal 2 karakter." };
  if (scopes.length === 0) return { error: "Pilih minimal satu scope." };

  try {
    const { raw } = await createApiKey(session.user.tenantId!, name, scopes);
    await logAudit({
      tenantId: session.user.tenantId!,
      actorId: session.user.id,
      action: "apikey.created",
      metadata: { name, scopes },
    });
    revalidatePath("/app/developer");
    return { success: "API key dibuat. Salin sekarang — tidak akan ditampilkan lagi.", rawKey: raw };
  } catch {
    return { error: "Gagal membuat API key." };
  }
}

export async function revokeApiKeyAction(formData: FormData): Promise<void> {
  const session = await requirePermission("apikey:manage");
  const id = String(formData.get("id"));
  await revokeApiKey(session.user.tenantId!, id);
  await logAudit({
    tenantId: session.user.tenantId!,
    actorId: session.user.id,
    action: "apikey.revoked",
    entityType: "api_key",
    entityId: id,
  });
  revalidatePath("/app/developer");
}

export async function createWebhookAction(
  _prev: HookResult,
  formData: FormData,
): Promise<HookResult> {
  const session = await requirePermission("apikey:manage");
  const url = String(formData.get("url") ?? "").trim();
  const events = formData
    .getAll("events")
    .map(String)
    .filter((e) => (WEBHOOK_EVENTS as readonly string[]).includes(e));
  if (!/^https?:\/\/.+/.test(url)) return { error: "URL harus diawali http(s)://." };
  if (events.length === 0) return { error: "Pilih minimal satu event." };

  try {
    const { secret } = await createWebhookEndpoint(session.user.tenantId!, url, events);
    await logAudit({
      tenantId: session.user.tenantId!,
      actorId: session.user.id,
      action: "webhook.created",
      metadata: { url, events },
    });
    revalidatePath("/app/developer");
    return { success: "Webhook dibuat. Simpan signing secret ini.", secret };
  } catch {
    return { error: "Gagal membuat webhook." };
  }
}

export async function deleteWebhookAction(formData: FormData): Promise<void> {
  const session = await requirePermission("apikey:manage");
  const id = String(formData.get("id"));
  await deleteWebhookEndpoint(session.user.tenantId!, id);
  revalidatePath("/app/developer");
}

export async function deliverWebhooksAction(
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  const session = await requirePermission("apikey:manage");
  const res = await deliverDueDeliveries(new Date(), session.user.tenantId!);
  revalidatePath("/app/developer");
  return {
    success: `Pengiriman diproses: ${res.processed} · sukses ${res.succeeded} · retry ${res.retried} · gagal ${res.failed}.`,
  };
}
