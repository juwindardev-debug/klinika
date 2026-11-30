import { requirePermission } from "@/lib/auth/session";
import { listApiKeys } from "@/lib/services/api-keys";
import {
  listWebhookEndpoints,
  listDeliveries,
} from "@/lib/services/webhook-dispatch";
import { formatDateShort, formatTimeHM } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import {
  CreateApiKeyForm,
  ApiKeyRowActions,
  CreateWebhookForm,
  DeleteWebhookButton,
  DeliverWebhooksButton,
} from "./developer-client";

export const metadata = { title: "Developer" };

export default async function DeveloperPage() {
  const session = await requirePermission("apikey:manage");
  const tenantId = session.user.tenantId!;
  const [keys, hooks, deliveries] = await Promise.all([
    listApiKeys(tenantId),
    listWebhookEndpoints(tenantId),
    listDeliveries(tenantId, 30),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Developer"
        subtitle="API keys, webhook, dan log pengiriman untuk integrasi."
        actions={<DeliverWebhooksButton />}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>API keys ({keys.length})</CardTitle>
          <div className="mt-4">
            {keys.length === 0 ? (
              <EmptyState title="Belum ada API key" />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Nama</TH>
                    <TH>Prefix</TH>
                    <TH>Scope</TH>
                    <TH>Status</TH>
                    <TH></TH>
                  </TR>
                </THead>
                <TBody>
                  {keys.map((k) => (
                    <TR key={k.id}>
                      <TD className="font-medium">{k.name}</TD>
                      <TD className="font-mono text-xs">{k.prefix}…</TD>
                      <TD className="text-xs text-[var(--color-muted)]">{k.scopes.join(", ")}</TD>
                      <TD>
                        <Badge tone={k.revokedAt ? "danger" : "success"}>
                          {k.revokedAt ? "revoked" : "active"}
                        </Badge>
                      </TD>
                      <TD>
                        <ApiKeyRowActions id={k.id} revoked={!!k.revokedAt} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </div>
          <div className="mt-5 border-t border-[var(--color-border)] pt-5">
            <div className="mb-2 text-sm font-medium">Buat API key baru</div>
            <CreateApiKeyForm />
          </div>
        </Card>

        <Card>
          <CardTitle>Webhook endpoints ({hooks.length})</CardTitle>
          <div className="mt-4">
            {hooks.length === 0 ? (
              <EmptyState title="Belum ada webhook" />
            ) : (
              <ul className="space-y-2">
                {hooks.map((h) => (
                  <li key={h.id} className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs">{h.url}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {h.events.map((e) => (
                          <Badge key={e} tone="neutral">{e}</Badge>
                        ))}
                      </div>
                    </div>
                    <DeleteWebhookButton id={h.id} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-5 border-t border-[var(--color-border)] pt-5">
            <div className="mb-2 text-sm font-medium">Buat webhook baru</div>
            <CreateWebhookForm />
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>Log pengiriman ({deliveries.length})</CardTitle>
        <div className="mt-4">
          {deliveries.length === 0 ? (
            <EmptyState title="Belum ada pengiriman" description="Event akan muncul setelah appointment dibuat/diubah." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Event</TH>
                  <TH>Status</TH>
                  <TH>HTTP</TH>
                  <TH>Percobaan</TH>
                  <TH>Waktu</TH>
                </TR>
              </THead>
              <TBody>
                {deliveries.map((d) => (
                  <TR key={d.id}>
                    <TD className="font-mono text-xs">{d.event}</TD>
                    <TD>
                      <Badge tone={d.status === "success" ? "success" : d.status === "failed" ? "danger" : "warning"}>
                        {d.status}
                      </Badge>
                    </TD>
                    <TD className="tabular-nums">{d.responseCode ?? "—"}</TD>
                    <TD className="tabular-nums">{d.attempts}</TD>
                    <TD className="text-[var(--color-muted)]">
                      {formatDateShort(d.createdAt)} {formatTimeHM(d.createdAt)}
                    </TD>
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
