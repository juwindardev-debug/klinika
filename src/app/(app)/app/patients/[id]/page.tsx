import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getPatient, getPatientVisits } from "@/lib/services/patients";
import { deletePatientAction } from "@/lib/actions/patients";
import { formatDateShort, formatTimeHM, formatDateLong } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/status-badge";
import type { AppointmentStatus } from "@/lib/domain/appointment-status";
import { PatientEditForm } from "../patient-forms";

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePermission("patient:read");
  const role = session.user.role as Role;
  const canManage = can(role, "patient:manage");
  const { id } = await params;

  const patient = await getPatient(session.user.tenantId!, id);
  if (!patient) notFound();
  const visits = await getPatientVisits(session.user.tenantId!, id);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/app/patients" className="text-sm text-[var(--color-muted)] hover:underline">
          ← Kembali ke daftar pasien
        </Link>
      </div>
      <PageHeader
        title={patient.fullName}
        subtitle={`Terdaftar ${formatDateLong(patient.createdAt)}`}
        actions={
          canManage ? (
            <form action={deletePatientAction}>
              <input type="hidden" name="id" value={patient.id} />
              <Button type="submit" variant="danger" size="sm">
                Hapus pasien
              </Button>
            </form>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Riwayat kunjungan ({visits.length})</CardTitle>
            <div className="mt-4">
              {visits.length === 0 ? (
                <EmptyState title="Belum ada kunjungan" />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Tanggal</TH>
                      <TH>Jam</TH>
                      <TH>Layanan</TH>
                      <TH>Dokter</TH>
                      <TH>Status</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {visits.map((v) => (
                      <TR key={v.appointmentId}>
                        <TD>{formatDateShort(v.startAt)}</TD>
                        <TD className="tabular-nums">{formatTimeHM(v.startAt)}</TD>
                        <TD>{v.serviceName}</TD>
                        <TD className="text-[var(--color-muted)]">{v.doctorName}</TD>
                        <TD>
                          <StatusBadge status={v.status as AppointmentStatus} />
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card>
            <CardTitle>{canManage ? "Edit data pasien" : "Data pasien"}</CardTitle>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--color-muted)]">Telepon</span>
                <span className="tabular-nums">{patient.phone ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-muted)]">Email</span>
                <span>{patient.email ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-muted)]">Tgl lahir</span>
                <span>{patient.dob ?? "—"}</span>
              </div>
            </div>
            {canManage ? (
              <div className="mt-5 border-t border-[var(--color-border)] pt-5">
                <PatientEditForm patient={patient} />
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
