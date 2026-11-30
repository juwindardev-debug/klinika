import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listPatients } from "@/lib/services/patients";
import { formatDateShort } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PatientCreateForm } from "./patient-forms";

export const metadata = { title: "Pasien" };

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requirePermission("patient:read");
  const role = session.user.role as Role;
  const canManage = can(role, "patient:manage");
  const { q } = await searchParams;
  const patients = await listPatients(session.user.tenantId!, { q: q?.trim() || undefined });

  return (
    <div className="space-y-6">
      <PageHeader title="Pasien" subtitle="Data pasien klinik dan riwayat kunjungan." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Daftar pasien ({patients.length})</CardTitle>
              <form action="/app/patients" method="get" className="flex items-center gap-2">
                <Input name="q" defaultValue={q ?? ""} placeholder="Cari nama/telepon/email…" className="h-9 w-56" />
                <Button type="submit" size="sm" variant="secondary">
                  Cari
                </Button>
              </form>
            </div>
            <div className="mt-4">
              {patients.length === 0 ? (
                <EmptyState
                  title={q ? "Tidak ada hasil" : "Belum ada pasien"}
                  description={q ? `Tidak ditemukan pasien untuk "${q}".` : "Tambahkan pasien pertama klinik Anda."}
                />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Nama</TH>
                      <TH>Telepon</TH>
                      <TH>Terdaftar</TH>
                      <TH></TH>
                    </TR>
                  </THead>
                  <TBody>
                    {patients.map((p) => (
                      <TR key={p.id}>
                        <TD className="font-medium">{p.fullName}</TD>
                        <TD className="tabular-nums">{p.phone ?? "—"}</TD>
                        <TD className="text-[var(--color-muted)]">{formatDateShort(p.createdAt)}</TD>
                        <TD>
                          <Link href={`/app/patients/${p.id}`} className="text-sm font-medium text-[var(--color-brand)] hover:underline">
                            Detail
                          </Link>
                        </TD>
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
              <CardTitle>Tambah pasien</CardTitle>
              <div className="mt-4">
                <PatientCreateForm />
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
