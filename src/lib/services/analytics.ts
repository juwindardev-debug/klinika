/**
 * Analytics service — all figures derived from live, tenant-scoped queries.
 *
 * PERFORMANCE: every query filters `tenant_id` explicitly (RLS is a backstop).
 * To keep the dashboard fast on high-latency links (e.g. Netlify↔Neon across
 * regions), all KPIs are consolidated into ONE query (via scalar subselects)
 * and all chart data into a SECOND query (array aggregation) — so the page
 * costs ~2 DB round-trips instead of ~12.
 */
import { sql } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";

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
    const num = (v: unknown) => Number(v ?? 0);

    // ---- Query 1: all scalar KPIs in a single round-trip ----
    const kpiRows = await tx.execute(sql`
      SELECT
        (SELECT count(*) FROM appointments WHERE tenant_id = ${tenantId}
           AND start_at >= ${today.toISOString()}::timestamptz AND start_at < ${tomorrow.toISOString()}::timestamptz)::int AS appt_today,
        (SELECT count(*) FROM appointments WHERE tenant_id = ${tenantId}
           AND start_at >= ${monthStart.toISOString()}::timestamptz AND start_at < ${tomorrow.toISOString()}::timestamptz)::int AS appt_month,
        (SELECT count(*) FROM appointments WHERE tenant_id = ${tenantId}
           AND start_at >= ${monthStart.toISOString()}::timestamptz AND start_at < ${tomorrow.toISOString()}::timestamptz
           AND status = 'completed')::int AS completed_month,
        (SELECT count(*) FROM appointments WHERE tenant_id = ${tenantId}
           AND start_at >= ${d30.toISOString()}::timestamptz AND status = 'no_show')::int AS noshow_30,
        (SELECT count(*) FROM appointments WHERE tenant_id = ${tenantId}
           AND start_at >= ${d30.toISOString()}::timestamptz)::int AS total_30,
        (SELECT count(*) FROM patients WHERE tenant_id = ${tenantId}
           AND created_at >= ${d30.toISOString()}::timestamptz)::int AS new_patients_30,
        (SELECT coalesce(sum(amount_cents),0) FROM invoices WHERE tenant_id = ${tenantId}
           AND status = 'paid' AND paid_at >= ${monthStart.toISOString()}::timestamptz
           AND paid_at < ${tomorrow.toISOString()}::timestamptz)::bigint AS revenue_month,
        (SELECT count(*) FROM memberships WHERE tenant_id = ${tenantId} AND status = 'active')::int AS staff_active,
        (SELECT count(*) FROM services WHERE tenant_id = ${tenantId} AND is_active = true)::int AS services_active
    `);
    const k = (kpiRows[0] ?? {}) as Record<string, unknown>;
    const total30 = num(k.total_30);

    // ---- Query 2: all chart data via array aggregation (single round-trip) ----
    const chartRows = await tx.execute(sql`
      SELECT
        (SELECT coalesce(json_agg(row_to_json(t)), '[]'::json) FROM (
           SELECT to_char(date_trunc('day', start_at AT TIME ZONE ${TZ}), 'YYYY-MM-DD') AS date,
                  count(*)::int AS count
           FROM appointments
           WHERE tenant_id = ${tenantId} AND start_at >= ${daysAgoJakarta(13).toISOString()}::timestamptz
           GROUP BY 1 ORDER BY 1
        ) t) AS trend,
        (SELECT coalesce(json_agg(row_to_json(t)), '[]'::json) FROM (
           SELECT status, count(*)::int AS count
           FROM appointments
           WHERE tenant_id = ${tenantId} AND start_at >= ${d30.toISOString()}::timestamptz
           GROUP BY status
        ) t) AS statuses,
        (SELECT coalesce(json_agg(row_to_json(t)), '[]'::json) FROM (
           SELECT to_char(date_trunc('month', paid_at AT TIME ZONE ${TZ}), 'YYYY-MM') AS month,
                  coalesce(sum(amount_cents),0)::bigint AS cents
           FROM invoices
           WHERE tenant_id = ${tenantId} AND status = 'paid' AND paid_at IS NOT NULL
             AND paid_at >= ${daysAgoJakarta(182).toISOString()}::timestamptz
           GROUP BY 1 ORDER BY 1
        ) t) AS revenue,
        (SELECT coalesce(json_agg(row_to_json(t)), '[]'::json) FROM (
           SELECT a.doctor_id::text AS "doctorId", u.name AS name, count(*)::int AS count
           FROM appointments a JOIN users u ON u.id = a.doctor_id
           WHERE a.tenant_id = ${tenantId} AND a.start_at >= ${d30.toISOString()}::timestamptz
           GROUP BY a.doctor_id, u.name ORDER BY count(*) DESC LIMIT 5
        ) t) AS doctors
    `);
    const cRow = (chartRows[0] ?? {}) as Record<string, unknown>;
    const trendRaw = (cRow.trend ?? []) as Array<{ date: string; count: number }>;
    const statusRaw = (cRow.statuses ?? []) as Array<{ status: string; count: number }>;
    const revenueRaw = (cRow.revenue ?? []) as Array<{ month: string; cents: string | number }>;
    const doctorRaw = (cRow.doctors ?? []) as Array<{ doctorId: string; name: string; count: number }>;

    // Zero-fill appointment trend (14 days).
    const trendMap = new Map<string, number>();
    for (const r of trendRaw) trendMap.set(r.date, Number(r.count));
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

    // Zero-fill revenue trend (6 months).
    const revMap = new Map<string, number>();
    for (const r of revenueRaw) revMap.set(r.month, Number(r.cents));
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

    const topDoctors: DoctorLoad[] = doctorRaw.map((r) => ({
      doctorId: r.doctorId,
      name: r.name ?? "—",
      count: Number(r.count),
    }));

    return {
      kpi: {
        appointmentsToday: num(k.appt_today),
        appointmentsThisMonth: num(k.appt_month),
        completedThisMonth: num(k.completed_month),
        noShowRate30d: total30 > 0 ? num(k.noshow_30) / total30 : 0,
        newPatients30d: num(k.new_patients_30),
        revenueThisMonthCents: num(k.revenue_month),
        activeStaff: num(k.staff_active),
        activeServices: num(k.services_active),
      },
      appointmentTrend,
      statusBreakdown: statusRaw.map((r) => ({ status: r.status, count: Number(r.count) })),
      revenueTrend,
      topDoctors,
    };
  });
}
