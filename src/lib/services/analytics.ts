/**
 * Analytics service — all figures derived from live, tenant-scoped queries.
 * Business tables are RLS-protected, so every read runs inside `withTenant`.
 */
import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { db } from "@/lib/db";
import {
  appointments,
  patients,
  services,
  memberships,
  invoices,
  users,
} from "@/lib/db/schema";

const TZ = "Asia/Jakarta";

function startOfTodayJakarta(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${ymd}T00:00:00+07:00`);
}

function startOfMonthJakarta(): Date {
  const ym = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  return new Date(`${ym}-01T00:00:00+07:00`);
}

function daysAgoJakarta(n: number): Date {
  const d = startOfTodayJakarta();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

export interface Kpi {
  appointmentsToday: number;
  appointmentsThisMonth: number;
  completedThisMonth: number;
  noShowRate30d: number; // 0..1
  newPatients30d: number;
  revenueThisMonthCents: number;
  activeStaff: number;
  activeServices: number;
}

export interface TrendPoint {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface StatusSlice {
  status: string;
  count: number;
}

export interface RevenuePoint {
  month: string; // YYYY-MM
  cents: number;
}

export interface DoctorLoad {
  doctorId: string;
  name: string;
  count: number;
}

export interface Analytics {
  kpi: Kpi;
  appointmentTrend: TrendPoint[];
  statusBreakdown: StatusSlice[];
  revenueTrend: RevenuePoint[];
  topDoctors: DoctorLoad[];
}

export async function getAnalytics(tenantId: string): Promise<Analytics> {
  const today = startOfTodayJakarta();
  const tomorrow = new Date(today.getTime() + 86400000);
  const monthStart = startOfMonthJakarta();
  const d30 = daysAgoJakarta(30);

  return withTenant(tenantId, async (tx) => {
    const num = (r: { c: unknown } | undefined) => Number(r?.c ?? 0);

    const [todayRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.tenantId, tenantId),
          gte(appointments.startAt, today),
          lt(appointments.startAt, tomorrow),
        ),
      );

    const [monthRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.tenantId, tenantId),
          gte(appointments.startAt, monthStart),
          lt(appointments.startAt, tomorrow),
        ),
      );

    const [completedRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.tenantId, tenantId),
          gte(appointments.startAt, monthStart),
          lt(appointments.startAt, tomorrow),
          eq(appointments.status, "completed"),
        ),
      );

    const [noShowRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.tenantId, tenantId),
          gte(appointments.startAt, d30),
          eq(appointments.status, "no_show"),
        ),
      );

    const [total30Row] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), gte(appointments.startAt, d30)));

    const [newPatientsRow] = await tx
      .select({ c: count() })
      .from(patients)
      .where(and(eq(patients.tenantId, tenantId), gte(patients.createdAt, d30)));

    const [revenueRow] = await tx
      .select({ c: sql<string>`coalesce(sum(${invoices.amountCents}), 0)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.tenantId, tenantId),
          eq(invoices.status, "paid"),
          gte(invoices.paidAt, monthStart),
          lt(invoices.paidAt, tomorrow),
        ),
      );

    const [staffRow] = await tx
      .select({ c: count() })
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.status, "active")));

    const [servicesRow] = await tx
      .select({ c: count() })
      .from(services)
      .where(and(eq(services.tenantId, tenantId), eq(services.isActive, true)));

    // Appointment trend — last 14 days grouped by Jakarta calendar day.
    const trendRows = await tx.execute(sql`
      SELECT to_char(date_trunc('day', start_at AT TIME ZONE ${TZ}), 'YYYY-MM-DD') AS d,
             count(*)::int AS c
      FROM appointments
      WHERE tenant_id = ${tenantId} AND start_at >= ${daysAgoJakarta(13).toISOString()}::timestamptz
      GROUP BY 1 ORDER BY 1
    `);

    // Status breakdown — last 30 days.
    const statusRows = await tx
      .select({ status: appointments.status, c: count() })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), gte(appointments.startAt, d30)))
      .groupBy(appointments.status);

    // Revenue trend — last 6 months (paid invoices) grouped by Jakarta month.
    const revenueRows = await tx.execute(sql`
      SELECT to_char(date_trunc('month', paid_at AT TIME ZONE ${TZ}), 'YYYY-MM') AS m,
             coalesce(sum(amount_cents), 0)::bigint AS c
      FROM invoices
      WHERE tenant_id = ${tenantId} AND status = 'paid' AND paid_at IS NOT NULL
        AND paid_at >= ${daysAgoJakarta(182).toISOString()}::timestamptz
      GROUP BY 1 ORDER BY 1
    `);

    // Top doctors by appointment count (last 30 days).
    const doctorRows = await tx.execute(sql`
      SELECT doctor_id::text AS id, count(*)::int AS c
      FROM appointments
      WHERE tenant_id = ${tenantId} AND start_at >= ${d30.toISOString()}::timestamptz
      GROUP BY doctor_id ORDER BY c DESC LIMIT 5
    `);

    // Zero-fill appointment trend.
    const trendMap = new Map<string, number>();
    for (const r of trendRows as unknown as Array<{ d: string; c: number }>) {
      trendMap.set(r.d, Number(r.c));
    }
    const appointmentTrend: TrendPoint[] = [];
    for (let i = 13; i >= 0; i--) {
      const day = daysAgoJakarta(i);
      const key = new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(day);
      appointmentTrend.push({ date: key, count: trendMap.get(key) ?? 0 });
    }

    // Zero-fill revenue trend (last 6 months).
    const revMap = new Map<string, number>();
    for (const r of revenueRows as unknown as Array<{ m: string; c: string }>) {
      revMap.set(r.m, Number(r.c));
    }
    const revenueTrend: RevenuePoint[] = [];
    const base = startOfMonthJakarta();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(base);
      d.setUTCMonth(d.getUTCMonth() - i);
      const key = new Intl.DateTimeFormat("en-CA", {
        timeZone: TZ,
        year: "numeric",
        month: "2-digit",
      }).format(d);
      revenueTrend.push({ month: key, cents: revMap.get(key) ?? 0 });
    }

    // Resolve doctor names.
    const doctorLoadRows = doctorRows as unknown as Array<{ id: string; c: number }>;
    let topDoctors: DoctorLoad[] = [];
    if (doctorLoadRows.length > 0) {
      const ids = doctorLoadRows.map((r) => r.id);
      const nameRows = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(inArray(users.id, ids));
      const nameMap = new Map(nameRows.map((u) => [u.id, u.name]));
      topDoctors = doctorLoadRows.map((r) => ({
        doctorId: r.id,
        name: nameMap.get(r.id) ?? "—",
        count: Number(r.c),
      }));
    }

    const total30 = num(total30Row);
    return {
      kpi: {
        appointmentsToday: num(todayRow),
        appointmentsThisMonth: num(monthRow),
        completedThisMonth: num(completedRow),
        noShowRate30d: total30 > 0 ? num(noShowRow) / total30 : 0,
        newPatients30d: num(newPatientsRow),
        revenueThisMonthCents: Number(revenueRow?.c ?? 0),
        activeStaff: num(staffRow),
        activeServices: num(servicesRow),
      },
      appointmentTrend,
      statusBreakdown: statusRows.map((r) => ({ status: r.status, count: Number(r.c) })),
      revenueTrend,
      topDoctors,
    };
  });
}
