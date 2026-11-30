/**
 * Staff read model — tenant-scoped via `withTenant`. (Dashboard metrics now
 * live in `src/lib/services/analytics.ts`.)
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { withTenant } from "@/lib/db/tenant";
import { memberships, users } from "@/lib/db/schema";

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
