import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listServices } from "@/lib/services/catalog";
import { formatIDR } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ServiceForm } from "./service-form";
import { ServiceRowActions } from "./service-row-actions";

export const metadata = { title: "Layanan" };

export default async function ServicesPage() {
  const session = await requirePermission("service:read");
  const role = session.user.role as Role;
  const services = await listServices(session.user.tenantId!);
  const canManage = can(role, "service:manage");

  return (
    <div className="space-y-6">
      <PageHeader title="Layanan" subtitle="Katalog layanan klinik, durasi, dan harga." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardTitle>Daftar layanan ({services.length})</CardTitle>
            <div className="mt-4">
              {services.length === 0 ? (
                <EmptyState title="Belum ada layanan" description="Tambahkan layanan pertama klinik Anda." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Nama</TH>
                      <TH>Durasi</TH>
                      <TH>Harga</TH>
                      <TH>Status</TH>
                      {canManage ? <TH>Aksi</TH> : null}
                    </TR>
                  </THead>
                  <TBody>
                    {services.map((s) => (
                      <TR key={s.id}>
                        <TD className="font-medium">{s.name}</TD>
                        <TD className="tabular-nums">{s.durationMin} mnt</TD>
                        <TD className="tabular-nums">{formatIDR(s.priceCents)}</TD>
                        <TD>
                          <Badge tone={s.isActive ? "success" : "neutral"}>
                            {s.isActive ? "aktif" : "nonaktif"}
                          </Badge>
                        </TD>
                        {canManage ? (
                          <TD>
                            <ServiceRowActions service={s} />
                          </TD>
                        ) : null}
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </div>
          </Card>
        </div>

        {canManage ? (
          <div>
            <Card>
              <CardTitle>Tambah layanan</CardTitle>
              <div className="mt-4">
                <ServiceForm />
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
