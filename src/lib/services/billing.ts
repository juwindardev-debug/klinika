/**
 * Billing & subscription service (mock provider).
 *
 * Flow: choose a plan → create an `open` invoice (mock) → simulate payment
 * (creates a `payments` row + emits a signed webhook) → webhook handler marks
 * the invoice paid and activates the subscription. No real money moves.
 *
 * All tenant-scoped reads/writes go through `withTenant` (subscriptions,
 * invoices, payments have RLS). `plans` is global (no RLS).
 */
import { and, count, eq, gte, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import {
  plans,
  subscriptions,
  invoices,
  payments,
  memberships,
  appointments,
  auditLogs,
} from "@/lib/db/schema";
import { ServiceError } from "./errors";
import { staffQuotaExceeded, appointmentQuotaExceeded } from "@/lib/domain/quota";

const PERIOD_DAYS = 30;

export interface Plan {
  id: string;
  code: string;
  name: string;
  priceCents: number;
  maxStaff: number;
  maxAppointmentsMonth: number;
  features: Record<string, unknown>;
}

export interface InvoiceView {
  id: string;
  number: string;
  planCode: string | null;
  amountCents: number;
  status: "open" | "paid" | "void";
  issuedAt: Date;
  paidAt: Date | null;
  periodStart: Date | null;
  periodEnd: Date | null;
}

export interface BillingState {
  plan: Plan;
  subscription: {
    status: "trialing" | "active" | "past_due" | "canceled";
    currentPeriodEnd: Date | null;
    trialEndsAt: Date | null;
  };
  usage: { staff: number; appointmentsThisMonth: number };
  invoices: InvoiceView[];
}

/* ---------------------------------- plans ---------------------------------- */

export async function listPlans(): Promise<Plan[]> {
  const rows = await db.select().from(plans).orderBy(plans.priceCents);
  return rows.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    priceCents: p.priceCents,
    maxStaff: p.maxStaff,
    maxAppointmentsMonth: p.maxAppointmentsMonth,
    features: (p.features ?? {}) as Record<string, unknown>,
  }));
}

async function planByCode(code: string): Promise<Plan> {
  const [p] = await db.select().from(plans).where(eq(plans.code, code)).limit(1);
  if (!p) throw new ServiceError("NO_PLAN", "Paket tidak ditemukan.");
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    priceCents: p.priceCents,
    maxStaff: p.maxStaff,
    maxAppointmentsMonth: p.maxAppointmentsMonth,
    features: (p.features ?? {}) as Record<string, unknown>,
  };
}

/* -------------------------------- usage ----------------------------------- */

function monthRangeJakarta(): [Date, Date] {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).format(now); // YYYY-MM
  const [y, m] = parts.split("-").map(Number);
  const start = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+07:00`);
  const nextMonth = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
  const end = new Date(
    `${nextMonth.y}-${String(nextMonth.m).padStart(2, "0")}-01T00:00:00+07:00`,
  );
  return [start, end];
}

export async function getStaffUsage(tenantId: string): Promise<number> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({ c: count() })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active")));
    return Number(row?.c ?? 0);
  });
}

export async function getMonthlyAppointmentUsage(tenantId: string): Promise<number> {
  const [start, end] = monthRangeJakarta();
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.tenantId, tenantId),
          gte(appointments.startAt, start),
          lt(appointments.startAt, end),
        ),
      );
    return Number(row?.c ?? 0);
  });
}

/* ------------------------------ billing state ------------------------------ */

export async function getBillingState(tenantId: string): Promise<BillingState> {
  const [staff, apptThisMonth] = await Promise.all([
    getStaffUsage(tenantId),
    getMonthlyAppointmentUsage(tenantId),
  ]);

  const sub = await withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.tenantId, tenantId))
      .limit(1);
    return row ?? null;
  });
  if (!sub) throw new ServiceError("NO_SUBSCRIPTION", "Langganan tidak ditemukan.");

  const plan = await planByCode(
    (await db.select({ code: plans.code }).from(plans).where(eq(plans.id, sub.planId)).limit(1))[0]
      ?.code ?? "free",
  );

  const invoiceRows = await withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: invoices.id,
        number: invoices.number,
        planCode: invoices.planCode,
        amountCents: invoices.amountCents,
        status: invoices.status,
        issuedAt: invoices.issuedAt,
        paidAt: invoices.paidAt,
        periodStart: invoices.periodStart,
        periodEnd: invoices.periodEnd,
      })
      .from(invoices)
      .where(eq(invoices.tenantId, tenantId))
      .orderBy(invoices.issuedAt);
  });

  return {
    plan,
    subscription: {
      status: sub.status,
      currentPeriodEnd: sub.currentPeriodEnd,
      trialEndsAt: sub.trialEndsAt,
    },
    usage: { staff, appointmentsThisMonth: apptThisMonth },
    invoices: invoiceRows,
  };
}

/* ------------------------------- quota asserts ----------------------------- */

export async function assertCanAddStaff(tenantId: string): Promise<void> {
  const state = await getBillingState(tenantId);
  if (staffQuotaExceeded(state.usage.staff, state.plan)) {
    throw new ServiceError(
      "STAFF_QUOTA",
      `Kuota staf paket ${state.plan.name} (${state.plan.maxStaff}) telah tercapai. Upgrade paket untuk menambah staf.`,
    );
  }
}

export async function assertCanCreateAppointment(tenantId: string): Promise<void> {
  const state = await getBillingState(tenantId);
  if (appointmentQuotaExceeded(state.usage.appointmentsThisMonth, state.plan)) {
    throw new ServiceError(
      "APPOINTMENT_QUOTA",
      `Kuota appointment bulan ini (${state.plan.maxAppointmentsMonth}) telah tercapai. Upgrade paket untuk melanjutkan.`,
    );
  }
}

/* ------------------------------- subscribe --------------------------------- */

function invoiceNumber(tenantId: string): string {
  const short = tenantId.replace(/-/g, "").slice(0, 6).toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase();
  return `INV-${short}-${stamp}`;
}

/** Choose a plan: free → immediate; paid → creates an open invoice. */
export async function subscribe(
  tenantId: string,
  planCode: string,
): Promise<{ invoiceId?: string }> {
  const plan = await planByCode(planCode);

  if (plan.priceCents === 0) {
    await withTenant(tenantId, async (tx) => {
      await tx
        .update(subscriptions)
        .set({ planId: plan.id, status: "active", updatedAt: new Date() })
        .where(eq(subscriptions.tenantId, tenantId));
      await tx.insert(auditLogs).values({
        tenantId,
        action: "subscription.changed",
        entityType: "subscription",
        metadata: { plan: plan.code },
      });
    });
    return {};
  }

  // Paid plan: create an open invoice (mock).
  return withTenant(tenantId, async (tx) => {
    const now = new Date();
    const periodEnd = new Date(now.getTime() + PERIOD_DAYS * 86400000);
    const [inv] = await tx
      .insert(invoices)
      .values({
        tenantId,
        number: invoiceNumber(tenantId),
        planCode: plan.code,
        amountCents: plan.priceCents,
        status: "open",
        periodStart: now,
        periodEnd,
        issuedAt: now,
      })
      .returning({ id: invoices.id });
    await tx.insert(auditLogs).values({
      tenantId,
      action: "invoice.created",
      entityType: "invoice",
      entityId: inv.id,
      metadata: { plan: plan.code, amount: plan.priceCents },
    });
    return { invoiceId: inv.id };
  });
}

/* ----------------------------- mock payment -------------------------------- */

/**
 * Simulate paying an open invoice. Creates a succeeded payment and returns the
 * webhook payload + signature for the caller to POST to the webhook endpoint.
 */
export async function payInvoiceMock(
  tenantId: string,
  invoiceId: string,
  secret: string,
): Promise<{ body: string; signature: string; paymentId: string }> {
  const inv = await withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, invoiceId)))
      .limit(1);
    return row ?? null;
  });
  if (!inv) throw new ServiceError("NOT_FOUND", "Invoice tidak ditemukan.");
  if (inv.status === "paid") throw new ServiceError("ALREADY_PAID", "Invoice sudah dibayar.");

  const paymentId = await withTenant(tenantId, async (tx) => {
    const [pay] = await tx
      .insert(payments)
      .values({
        tenantId,
        invoiceId,
        provider: "mock",
        providerRef: `mock_${Math.random().toString(36).slice(2, 12)}`,
        amountCents: inv.amountCents,
        status: "succeeded",
        paidAt: new Date(),
        rawPayload: { method: "mock_card", last4: "4242" },
      })
      .returning({ id: payments.id });
    return pay.id;
  });

  const { signMockPayload } = await import("./webhook");
  const body = JSON.stringify({
    id: `evt_${paymentId.slice(0, 8)}`,
    type: "payment.succeeded",
    data: {
      invoiceId,
      tenantId,
      paymentId,
      amountCents: inv.amountCents,
      planCode: inv.planCode,
    },
  });
  const signature = await signMockPayload(secret, body);
  return { body, signature, paymentId };
}

/* --------------------------- webhook processing ---------------------------- */

export interface WebhookEvent {
  type: string;
  data: {
    invoiceId: string;
    tenantId: string;
    paymentId: string;
    amountCents: number;
    planCode: string | null;
  };
}

/** Apply a verified payment.succeeded event (idempotent). */
export async function applyPaymentSucceeded(event: WebhookEvent): Promise<void> {
  if (event.type !== "payment.succeeded") return;
  const { tenantId, invoiceId, planCode } = event.data;
  if (!tenantId || !invoiceId) throw new ServiceError("BAD_EVENT", "Event tidak lengkap.");

  const plan = planCode ? await planByCode(planCode) : null;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + PERIOD_DAYS * 86400000);

  await withTenant(tenantId, async (tx) => {
    const [inv] = await tx
      .select({ status: invoices.status })
      .from(invoices)
      .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, invoiceId)))
      .limit(1);
    if (!inv) throw new ServiceError("NOT_FOUND", "Invoice tidak ditemukan.");
    if (inv.status === "paid") return; // idempotent

    await tx
      .update(invoices)
      .set({ status: "paid", paidAt: now })
      .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, invoiceId)));

    if (plan) {
      await tx
        .update(subscriptions)
        .set({
          planId: plan.id,
          status: "active",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          updatedAt: now,
        })
        .where(eq(subscriptions.tenantId, tenantId));
    }

    await tx.insert(auditLogs).values({
      tenantId,
      action: "invoice.paid",
      entityType: "invoice",
      entityId: invoiceId,
      metadata: { plan: planCode, amount: event.data.amountCents },
    });

    // Emit outgoing webhook event.
    const { enqueueEventTx } = await import("./webhook-dispatch");
    await enqueueEventTx(tx, tenantId, "invoice.paid", {
      invoiceId,
      amountCents: event.data.amountCents,
      planCode,
    });
  });
}
