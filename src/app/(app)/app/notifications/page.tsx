import { requireStaffSession } from "@/lib/auth/session";
import { listNotifications } from "@/lib/services/notifications";
import { formatDateShort, formatTimeHM } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { RunRemindersButton, MarkAllReadButton } from "./notifications-client";

export const metadata = { title: "Notifikasi" };

export default async function NotificationsPage() {
  const session = await requireStaffSession();
  const tenantId = session.user.tenantId!;
  const items = await listNotifications(tenantId, session.user.id);
  const unread = items.filter((i) => !i.readAt).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifikasi"
        subtitle={`${unread} belum dibaca dari ${items.length} notifikasi.`}
        actions={
          <div className="flex items-center gap-2">
            <MarkAllReadButton />
            <RunRemindersButton />
          </div>
        }
      />

      <Card>
        <CardTitle>Kotak masuk</CardTitle>
        <div className="mt-4">
          {items.length === 0 ? (
            <EmptyState
              title="Belum ada notifikasi"
              description="Notifikasi pengingat appointment akan muncul di sini."
            />
          ) : (
            <ul className="divide-y divide-[var(--color-border)]/60">
              {items.map((n) => (
                <li key={n.id} className="flex items-start gap-3 py-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.readAt ? "bg-[var(--color-border)]" : "bg-[var(--color-brand)]"
                    }`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{n.title}</span>
                      {!n.readAt ? <Badge tone="brand">baru</Badge> : null}
                    </div>
                    <p className="text-sm text-[var(--color-muted)]">{n.body}</p>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {formatDateShort(n.createdAt)} {formatTimeHM(n.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
