import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listAppointmentsByDate, listNotesForAppointments } from "@/lib/services/appointments";
import { listPatients } from "@/lib/services/patients";
import { listDoctors, listServices } from "@/lib/services/catalog";
import { allowedTransitions } from "@/lib/domain/appointment-status";
import {
  addDaysStr,
  formatDateLong,
  formatTimeHM,
  jakartaToday,
} from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { AppointmentCreateForm } from "./appointment-create-form";
import { AppointmentActions, type NoteView } from "./appointment-actions";

export const metadata = { title: "Appointment" };

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await requirePermission("appointment:read");
  const role = session.user.role as Role;
  const tenantId = session.user.tenantId!;
  const canManage = can(role, "appointment:manage");
  const canNote = can(role, "note:manage");

  const { date: dateParam } = await searchParams;
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : jakartaToday();
  const prev = addDaysStr(date, -1);
  const next = addDaysStr(date, 1);

  const [appts, patients, doctors, services] = await Promise.all([
    listAppointmentsByDate(tenantId, date),
    listPatients(tenantId),
    listDoctors(tenantId),
    listServices(tenantId, { activeOnly: true }),
  ]);

  // Notes for all appointments in ONE batch query (avoids an N+1 round-trip).
  let notesByAppt = new Map<string, NoteView[]>();
  if (canNote && appts.length > 0) {
    const notesMap = await listNotesForAppointments(
      tenantId,
      appts.map((a) => a.id),
    );
    notesByAppt = new Map(
      [...notesMap.entries()].map(([id, rows]) => [
        id,
        rows.map((n) => ({ id: n.id, content: n.content, authorName: n.authorName })),
      ]),
    );
  }

  const createDisabled = patients.length === 0 || doctors.length === 0 || services.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointment"
        subtitle="Kelola jadwal dan antrean pasien."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/app/appointments?date=${prev}`}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-sm hover:bg-[var(--color-surface)]"
            >
              ← Sebelumnya
            </Link>
            <Link
              href={`/app/appointments?date=${jakartaToday()}`}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-sm hover:bg-[var(--color-surface)]"
            >
              Hari ini
            </Link>
            <Link
              href={`/app/appointments?date=${next}`}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-sm hover:bg-[var(--color-surface)]"
            >
              Berikutnya →
            </Link>
          </div>
        }
      />

      <div className="text-sm font-medium">{formatDateLong(new Date(`${date}T12:00:00+07:00`))}</div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardTitle>Antrean ({appts.length})</CardTitle>
            <div className="mt-4">
              {appts.length === 0 ? (
                <EmptyState title="Belum ada appointment" description="Buat appointment baru di panel kanan." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Jam</TH>
                      <TH>Pasien</TH>
                      <TH>Layanan</TH>
                      <TH>Dokter</TH>
                      <TH>Status</TH>
                      <TH>Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {appts.map((a) => (
                      <TR key={a.id}>
                        <TD className="whitespace-nowrap font-medium tabular-nums">
                          {formatTimeHM(a.startAt)}–{formatTimeHM(a.endAt)}
                        </TD>
                        <TD>
                          <Link href={`/app/patients/${a.patientId}`} className="font-medium hover:underline">
                            {a.patientName}
                          </Link>
                          {a.source === "public" ? (
                            <span className="ml-1 text-xs text-[var(--color-muted)]">(online)</span>
                          ) : null}
                        </TD>
                        <TD>{a.serviceName}</TD>
                        <TD className="text-[var(--color-muted)]">{a.doctorName}</TD>
                        <TD>
                          <StatusBadge status={a.status} />
                        </TD>
                        <TD>
                          <AppointmentActions
                            appointmentId={a.id}
                            status={a.status}
                            allowed={allowedTransitions(a.status)}
                            canManage={canManage}
                            canNote={canNote}
                            notes={notesByAppt.get(a.id) ?? []}
                            rescheduleDefaultDate={date}
                          />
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
              <CardTitle>Buat appointment</CardTitle>
              <div className="mt-4">
                {createDisabled ? (
                  <p className="text-sm text-[var(--color-muted)]">
                    Pastikan sudah ada <strong>pasien</strong>, <strong>dokter</strong> (staf peran
                    Dokter), dan <strong>layanan aktif</strong>.
                  </p>
                ) : (
                  <AppointmentCreateForm
                    defaultDate={date}
                    patients={patients.map((p) => ({ id: p.id, name: p.fullName }))}
                    doctors={doctors.map((d) => ({ id: d.id, name: d.name }))}
                    services={services.map((s) => ({ id: s.id, name: s.name }))}
                  />
                )}
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
