import { requirePermission } from "@/lib/auth/session";
import { listAuditLogs, listAuditActors } from "@/lib/services/audit";
import { formatDateShort, formatTimeHM } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Audit Log" };

const ACTION_TONE = (action: string) => {
  if (action.includes("failed") || action.includes("deleted")) return "danger" as const;
  if (action.includes("created") || action.includes("joined") || action.includes("paid")) return "success" as const;
  if (action.includes("updated") || action.includes("changed")) return "brand" as const;
  return "neutral" as const;
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ actor?: string; action?: string; from?: string; to?: string }>;
}) {
  const session = await requirePermission("audit:read");
  const tenantId = session.user.tenantId!;
  const sp = await searchParams;

  const [entries, actors] = await Promise.all([
    listAuditLogs(tenantId, {
      actorId: sp.actor || undefined,
      action: sp.action || undefined,
      from: sp.from || undefined,
      to: sp.to || undefined,
    }),
    listAuditActors(tenantId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Log" subtitle="Jejak aktivitas sensitif di klinik Anda." />

      <Card>
        <form method="get" action="/app/audit" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="f-actor" className="mb-1 block text-xs text-[var(--color-muted)]">Aktor</label>
            <Select id="f-actor" name="actor" defaultValue={sp.actor ?? ""} className="h-9">
              <option value="">Semua</option>
              {actors.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="f-action" className="mb-1 block text-xs text-[var(--color-muted)]">Aksi (awalan)</label>
            <Input id="f-action" name="action" defaultValue={sp.action ?? ""} placeholder="mis. appointment" className="h-9" />
          </div>
          <div>
            <label htmlFor="f-from" className="mb-1 block text-xs text-[var(--color-muted)]">Dari</label>
            <Input id="f-from" name="from" type="date" defaultValue={sp.from ?? ""} className="h-9" />
          </div>
          <div>
            <label htmlFor="f-to" className="mb-1 block text-xs text-[var(--color-muted)]">Sampai</label>
            <Input id="f-to" name="to" type="date" defaultValue={sp.to ?? ""} className="h-9" />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm">Filter</Button>
            <a href="/app/audit" className="text-sm text-[var(--color-muted)] hover:underline">Reset</a>
          </div>
        </form>
      </Card>

      <Card>
        <CardTitle>Aktivitas ({entries.length})</CardTitle>
        <div className="mt-4">
          {entries.length === 0 ? (
            <EmptyState title="Belum ada aktivitas" description="Aktivitas akan muncul saat pengguna melakukan aksi." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Waktu</TH>
                  <TH>Aktor</TH>
                  <TH>Aksi</TH>
                  <TH>Entitas</TH>
                  <TH>Detail</TH>
                  <TH>IP</TH>
                </TR>
              </THead>
              <TBody>
                {entries.map((e) => (
                  <TR key={e.id}>
                    <TD className="whitespace-nowrap text-[var(--color-muted)]">
                      {formatDateShort(e.createdAt)} {formatTimeHM(e.createdAt)}
                    </TD>
                    <TD>
                      <div className="font-medium">{e.actorName ?? "Sistem"}</div>
                      <div className="text-xs text-[var(--color-muted)]">{e.actorEmail ?? "—"}</div>
                    </TD>
                    <TD>
                      <Badge tone={ACTION_TONE(e.action)}>{e.action}</Badge>
                    </TD>
                    <TD className="text-[var(--color-muted)]">{e.entityType ?? "—"}</TD>
                    <TD className="max-w-[220px] truncate text-xs text-[var(--color-muted)]">
                      {e.metadata ? JSON.stringify(e.metadata) : "—"}
                    </TD>
                    <TD className="text-xs text-[var(--color-muted)]">{e.ip ?? "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}
