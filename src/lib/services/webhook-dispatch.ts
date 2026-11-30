/**
 * Outgoing webhooks — endpoints, event enqueue, and signed delivery with retry.
 *
 * Flow: a domain event (e.g. appointment.created) → `enqueueEvent` creates one
 * `webhook_deliveries` row per subscribed endpoint. `deliverDueDeliveries`
 * (cron / manual) POSTs each pending delivery with an HMAC signature
 * (`t=<ts>,v1=<hex>`) and records the result, retrying with exponential backoff.
 */
import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import { tenants, webhookEndpoints, webhookDeliveries } from "@/lib/db/schema";
import {
  generateWebhookSecret,
  encryptSecret,
  decryptSecret,
  signWebhookPayload,
} from "./webhook";
import { ServiceError } from "./errors";
import { WEBHOOK_EVENTS } from "@/lib/api/constants";

const MAX_ATTEMPTS = 5;
const DELIVERY_TIMEOUT_MS = 5000;

export { WEBHOOK_EVENTS };

/* ------------------------------- endpoints --------------------------------- */

export async function createWebhookEndpoint(
  tenantId: string,
  url: string,
  events: string[],
): Promise<{ id: string; secret: string }> {
  const secret = generateWebhookSecret();
  const secretCiphertext = await encryptSecret(secret);
  // We keep a hash column populated too (defensive), though delivery uses ciphertext.
  const { hashApiKey } = await import("./webhook");
  const secretHash = await hashApiKey(secret);

  const [row] = await withTenant(tenantId, (tx) =>
    tx
      .insert(webhookEndpoints)
      .values({ tenantId, url, secretHash, secretCiphertext, events, isActive: true })
      .returning({ id: webhookEndpoints.id }),
  );
  return { id: row.id, secret };
}

export interface EndpointRow {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
  createdAt: Date;
}

export async function listWebhookEndpoints(tenantId: string): Promise<EndpointRow[]> {
  return withTenant(tenantId, (tx) =>
    tx
      .select({
        id: webhookEndpoints.id,
        url: webhookEndpoints.url,
        events: webhookEndpoints.events,
        isActive: webhookEndpoints.isActive,
        createdAt: webhookEndpoints.createdAt,
      })
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.tenantId, tenantId))
      .orderBy(desc(webhookEndpoints.createdAt)),
  );
}

export async function deleteWebhookEndpoint(tenantId: string, id: string): Promise<void> {
  await withTenant(tenantId, (tx) =>
    tx
      .delete(webhookEndpoints)
      .where(and(eq(webhookEndpoints.tenantId, tenantId), eq(webhookEndpoints.id, id))),
  );
}

/* --------------------------------- enqueue --------------------------------- */

type Tx = Parameters<Parameters<typeof withTenant>[1]>[0];

/** Enqueue deliveries for an event within an existing tenant transaction. */
export async function enqueueEventTx(
  tx: Tx,
  tenantId: string,
  event: string,
  data: Record<string, unknown>,
): Promise<void> {
  const endpoints = await tx
    .select({ id: webhookEndpoints.id, events: webhookEndpoints.events })
    .from(webhookEndpoints)
    .where(and(eq(webhookEndpoints.tenantId, tenantId), eq(webhookEndpoints.isActive, true)));

  const subscribed = endpoints.filter((e) => e.events.includes(event));
  if (subscribed.length === 0) return;

  await tx.insert(webhookDeliveries).values(
    subscribed.map((e) => ({
      tenantId,
      endpointId: e.id,
      event,
      payload: data,
      status: "pending" as const,
      attempts: 0,
      nextRetryAt: new Date(),
    })),
  );
}

/** Enqueue an event outside a transaction (opens its own tenant tx). */
export async function enqueueEvent(
  tenantId: string,
  event: string,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await withTenant(tenantId, (tx) => enqueueEventTx(tx, tenantId, event, data));
  } catch {
    // best-effort: never break the main flow
  }
}

/* -------------------------------- delivery --------------------------------- */

export interface DeliveryRow {
  id: string;
  event: string;
  status: "pending" | "success" | "failed";
  responseCode: number | null;
  attempts: number;
  nextRetryAt: Date | null;
  createdAt: Date;
}

export async function listDeliveries(tenantId: string, limit = 50): Promise<DeliveryRow[]> {
  return withTenant(tenantId, (tx) =>
    tx
      .select({
        id: webhookDeliveries.id,
        event: webhookDeliveries.event,
        status: webhookDeliveries.status,
        responseCode: webhookDeliveries.responseCode,
        attempts: webhookDeliveries.attempts,
        nextRetryAt: webhookDeliveries.nextRetryAt,
        createdAt: webhookDeliveries.createdAt,
      })
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.tenantId, tenantId))
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(limit),
  );
}

export interface DeliveryRunResult {
  processed: number;
  succeeded: number;
  retried: number;
  failed: number;
}

function backoffMs(attempts: number): number {
  // 1min, 2min, 4min, 8min … capped at 1h
  return Math.min(60 * 60 * 1000, 60 * 1000 * 2 ** Math.max(0, attempts - 1));
}

async function deliverOne(
  tenantId: string,
  delivery: { id: string; endpointId: string; event: string; payload: unknown; attempts: number },
): Promise<"success" | "retry" | "failed"> {
  const [endpoint] = await withTenant(tenantId, (tx) =>
    tx
      .select({ url: webhookEndpoints.url, cipher: webhookEndpoints.secretCiphertext })
      .from(webhookEndpoints)
      .where(and(eq(webhookEndpoints.tenantId, tenantId), eq(webhookEndpoints.id, delivery.endpointId)))
      .limit(1),
  );
  if (!endpoint || !endpoint.cipher) {
    await withTenant(tenantId, (tx) =>
      tx
        .update(webhookDeliveries)
        .set({ status: "failed" })
        .where(eq(webhookDeliveries.id, delivery.id)),
    );
    return "failed";
  }

  const secret = await decryptSecret(endpoint.cipher);
  const body = JSON.stringify({
    id: delivery.id,
    event: delivery.event,
    data: delivery.payload,
    created: Math.floor(Date.now() / 1000),
  });
  const ts = Math.floor(Date.now() / 1000);
  const signature = await signWebhookPayload(secret, ts, body);

  let responseCode: number | null = null;
  let ok = false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-klinika-event": delivery.event,
        "x-klinika-signature": signature,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    responseCode = res.status;
    ok = res.status >= 200 && res.status < 300;
  } catch {
    ok = false;
  }

  const attempts = delivery.attempts + 1;
  if (ok) {
    await withTenant(tenantId, (tx) =>
      tx
        .update(webhookDeliveries)
        .set({ status: "success", responseCode, attempts, nextRetryAt: null })
        .where(eq(webhookDeliveries.id, delivery.id)),
    );
    return "success";
  }

  if (attempts >= MAX_ATTEMPTS) {
    await withTenant(tenantId, (tx) =>
      tx
        .update(webhookDeliveries)
        .set({ status: "failed", responseCode, attempts, nextRetryAt: null })
        .where(eq(webhookDeliveries.id, delivery.id)),
    );
    return "failed";
  }

  await withTenant(tenantId, (tx) =>
    tx
      .update(webhookDeliveries)
      .set({
        status: "pending",
        responseCode,
        attempts,
        nextRetryAt: new Date(Date.now() + backoffMs(attempts)),
      })
      .where(eq(webhookDeliveries.id, delivery.id)),
  );
  return "retry";
}

/** Process due deliveries. Scoped to `tenantId` if given (manual run). */
export async function deliverDueDeliveries(
  now = new Date(),
  tenantId?: string,
): Promise<DeliveryRunResult> {
  const tenantIds = tenantId
    ? [tenantId]
    : (await db.select({ id: tenants.id }).from(tenants)).map((t) => t.id);

  let processed = 0;
  let succeeded = 0;
  let retried = 0;
  let failed = 0;

  for (const tid of tenantIds) {
    const due = await withTenant(tid, (tx) =>
      tx
        .select()
        .from(webhookDeliveries)
        .where(
          and(
            eq(webhookDeliveries.tenantId, tid),
            eq(webhookDeliveries.status, "pending"),
            lte(webhookDeliveries.nextRetryAt, now),
          ),
        )
        .limit(100),
    );

    for (const d of due) {
      processed += 1;
      const outcome = await deliverOne(tid, {
        id: d.id,
        endpointId: d.endpointId,
        event: d.event,
        payload: d.payload,
        attempts: d.attempts,
      });
      if (outcome === "success") succeeded += 1;
      else if (outcome === "retry") retried += 1;
      else failed += 1;
    }
  }

  return { processed, succeeded, retried, failed };
}

export { ServiceError };
