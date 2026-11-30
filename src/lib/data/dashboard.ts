/**
 * Dashboard read model — all numbers come from real, tenant-scoped queries
 * through `withTenant` (RLS-enforced). No static/demo values.
 */
import { and, count, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import { appointments, patients, services, memberships, users } from "@/lib/db/schema";

function startOfTodayUTC(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export interface DashboardStats {
  appointmentsToday: number;
  noShowRate30d: number; // 0..1
  newPatients30d: number;
  staffCount: number;
  activeServices: number;
  statusBreakdown: { status: string; count: number }[];
}

export async function getDashboardStats(tenantId: string): Promise<DashboardStats> {
  const today = startOfTodayUTC();
  const tomorrow = new Date(today.getTime() + 86400000);
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 86400000);

  return withTenant(tenantId, async (tx) => {
    const [todayRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(and(gte(appointments.startAt, today), lt(appointments.startAt, tomorrow)));

    const [noShowRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(and(gte(appointments.startAt, thirtyDaysAgo), eq(appointments.status, "no_show")));

    const [totalRecentRow] = await tx
      .select({ c: count() })
      .from(appointments)
      .where(gte(appointments.startAt, thirtyDaysAgo));

    const [newPatientsRow] = await tx
      .select({ c: count() })
      .from(patients)
      .where(gte(patients.createdAt, thirtyDaysAgo));

    const [staffRow] = await tx
      .select({ c: count() })
      .from(memberships)
      .where(eq(memberships.tenantId, tenantId));

    const [servicesRow] = await tx
      .select({ c: count() })
      .from(services)
      .where(eq(services.isActive, true));

    const statusRows = await tx
      .select({ status: appointments.status, count: count() })
      .from(appointments)
      .where(gte(appointments.startAt, thirtyDaysAgo))
      .groupBy(appointments.status);

    const totalRecent = Number(totalRecentRow?.c ?? 0);
    const noShow = Number(noShowRow?.c ?? 0);

    return {
      appointmentsToday: Number(todayRow?.c ?? 0),
      noShowRate30d: totalRecent > 0 ? noShow / totalRecent : 0,
      newPatients30d: Number(newPatientsRow?.c ?? 0),
      staffCount: Number(staffRow?.c ?? 0),
      activeServices: Number(servicesRow?.c ?? 0),
      statusBreakdown: statusRows.map((r) => ({ status: r.status, count: Number(r.count) })),
    };
  });
}

export interface StaffMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

export async function listStaff(tenantId: string): Promise<StaffMember[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        membershipId: memberships.id,
        userId: memberships.userId,
        role: memberships.role,
        status: memberships.status,
      })
      .from(memberships)
      .where(eq(memberships.tenantId, tenantId));

    // Join user details (users table has no RLS; safe to query directly).
    const userIds = rows.map((r) => r.userId);
    if (userIds.length === 0) return [];
    const userRows = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(inArray(users.id, userIds));

    const byId = new Map(userRows.map((u) => [u.id, u]));
    return rows.map((r) => ({
      membershipId: r.membershipId,
      userId: r.userId,
      role: r.role,
      status: r.status,
      name: byId.get(r.userId)?.name ?? "—",
      email: byId.get(r.userId)?.email ?? "—",
    }));
  });
}
