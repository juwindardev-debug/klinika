/**
 * In-app notifications (per staff user, tenant-scoped). Table has RLS.
 */
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { notifications } from "@/lib/db/schema";

export interface NotificationRow {
  id: string;
  title: string;
  body: string;
  readAt: Date | null;
  createdAt: Date;
}

export async function listNotifications(
  tenantId: string,
  userId: string,
  limit = 50,
): Promise<NotificationRow[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: notifications.id,
        title: notifications.title,
        body: notifications.body,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(and(eq(notifications.tenantId, tenantId), eq(notifications.userId, userId)))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
  });
}

export async function unreadCount(tenantId: string, userId: string): Promise<number> {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .select({ c: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.tenantId, tenantId),
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
        ),
      );
    return Number(row?.c ?? 0);
  });
}

export async function markAllRead(tenantId: string, userId: string): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.tenantId, tenantId),
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
        ),
      );
  });
}

export async function markRead(
  tenantId: string,
  userId: string,
  id: string,
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    await tx
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.tenantId, tenantId),
          eq(notifications.userId, userId),
          eq(notifications.id, id),
        ),
      );
  });
}
