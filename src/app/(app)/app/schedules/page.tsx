import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listDoctors, listSchedules, listDaysOff } from "@/lib/services/catalog";
import { deleteScheduleAction, deleteDayOffAction } from "@/lib/actions/schedules";
import { WEEKDAYS_ID_LONG, timeToString, formatDateShort } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ScheduleForm, DayOffForm } from "./schedule-forms";

export const metadata = { title: "Jadwal Dokter" };

export default async function SchedulesPage() {
  const session = await requirePermission("schedule:read");
  const role = session.user.role as Role;
  const canManage = can(role, "schedule:manage");
  const tenantId = session.user.tenantId!;

  const [doctors, schedules, daysOff] = await Promise.all([
    listDoctors(tenantId),
    listSchedules(tenantId),
    listDaysOff(tenantId),
  ]);
  const doctorName = new Map(doctors.map((d) => [d.id, d.name]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jadwal Dokter"
        subtitle="Atur jam praktik mingguan dan hari libur dokter."
      />

      {doctors.length === 0 ? (
        <EmptyState
          title="Belum ada dokter"
          description="Undang staf dengan peran Dokter terlebih dahulu di menu Staf & Peran."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardTitle>Jam praktik ({schedules.length})</CardTitle>
              <div className="mt-4">
                {schedules.length === 0 ? (
                  <EmptyState title="Belum ada jam praktik" />
                ) : (
                  <Table>
                    <THead>
                      <TR>
                        <TH>Dokter</TH>
                        <TH>Hari</TH>
                        <TH>Jam</TH>
                        <TH>Slot</TH>
                        {canManage ? <TH></TH> : null}
                      </TR>
                    </THead>
                    <TBody>
                      {schedules.map((s) => (
                        <TR key={s.id}>
                          <TD className="font-medium">{doctorName.get(s.doctorId) ?? "—"}</TD>
                          <TD>{WEEKDAYS_ID_LONG[s.weekday]}</TD>
                          <TD className="tabular-nums">
                            {timeToString(s.startTime)}–{timeToString(s.endTime)}
                          </TD>
                          <TD className="tabular-nums">{s.slotMinutes} mnt</TD>
                          {canManage ? (
                            <TD>
                              <form action={deleteScheduleAction}>
                                <input type="hidden" name="id" value={s.id} />
                                <button className="text-xs text-[var(--color-danger)] hover:underline">
                                  Hapus
                                </button>
                              </form>
                            </TD>
                          ) : null}
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </div>
            </Card>

            <Card>
              <CardTitle>Hari libur ({daysOff.length})</CardTitle>
              <div className="mt-4">
                {daysOff.length === 0 ? (
                  <EmptyState title="Belum ada hari libur" />
                ) : (
                  <Table>
                    <THead>
                      <TR>
                        <TH>Dokter</TH>
                        <TH>Tanggal</TH>
                        <TH>Alasan</TH>
                        {canManage ? <TH></TH> : null}
                      </TR>
                    </THead>
                    <TBody>
                      {daysOff.map((d) => (
                        <TR key={d.id}>
                          <TD className="font-medium">{doctorName.get(d.doctorId) ?? "—"}</TD>
                          <TD>{formatDateShort(new Date(`${d.date}T00:00:00+07:00`))}</TD>
                          <TD className="text-[var(--color-muted)]">{d.reason ?? "—"}</TD>
                          {canManage ? (
                            <TD>
                              <form action={deleteDayOffAction}>
                                <input type="hidden" name="id" value={d.id} />
                                <button className="text-xs text-[var(--color-danger)] hover:underline">
                                  Hapus
                                </button>
                              </form>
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
            <div className="space-y-4">
              <Card>
                <CardTitle>Tambah jam praktik</CardTitle>
                <div className="mt-4">
                  <ScheduleForm doctors={doctors} />
                </div>
              </Card>
              <Card>
                <CardTitle>Tambah hari libur</CardTitle>
                <div className="mt-4">
                  <DayOffForm doctors={doctors} />
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
