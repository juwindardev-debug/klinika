import { requireStaffSession } from "@/lib/auth/session";
import { getAnalytics } from "@/lib/services/analytics";
import { formatIDR } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  AppointmentTrendChart,
  RevenueBarChart,
  StatusPieChart,
  TopDoctorsChart,
} from "./dashboard-charts";

export const metadata = { title: "Dashboard" };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <div className="text-sm text-[var(--color-muted)]">{label}</div>
      <div className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums">
        {value}
      </div>
      {hint ? <div className="mt-1 text-xs text-[var(--color-muted)]">{hint}</div> : null}
    </Card>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string }>;
}) {
  const session = await requireStaffSession();
  const { forbidden } = await searchParams;
  const a = await getAnalytics(session.user.tenantId!);
  const { kpi } = a;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan"
        subtitle="Metrik operasional klinik Anda — diambil langsung dari database."
      />

      {forbidden ? (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]"
        >
          Anda tidak memiliki izin untuk mengakses halaman tersebut.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Appointment hari ini" value={String(kpi.appointmentsToday)} />
        <Stat
          label="Appointment bulan ini"
          value={String(kpi.appointmentsThisMonth)}
          hint={`${kpi.completedThisMonth} selesai`}
        />
        <Stat label="No-show rate (30 hari)" value={`${Math.round(kpi.noShowRate30d * 100)}%`} />
        <Stat label="Pasien baru (30 hari)" value={String(kpi.newPatients30d)} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Pendapatan bulan ini" value={formatIDR(kpi.revenueThisMonthCents)} />
        <Stat label="Staf aktif" value={String(kpi.activeStaff)} />
        <Stat label="Layanan aktif" value={String(kpi.activeServices)} />
        <Stat label="Peran Anda" value={String(session.user.role)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Appointment — 14 hari terakhir</CardTitle>
          <div className="mt-4">
            <AppointmentTrendChart data={a.appointmentTrend} />
          </div>
        </Card>
        <Card>
          <CardTitle>Distribusi status (30 hari)</CardTitle>
          <div className="mt-4">
            <StatusPieChart data={a.statusBreakdown} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Pendapatan — 6 bulan</CardTitle>
          <div className="mt-4">
            <RevenueBarChart data={a.revenueTrend} />
          </div>
        </Card>
        <Card>
          <CardTitle>Dokter tersibuk (30 hari)</CardTitle>
          <div className="mt-4">
            <TopDoctorsChart data={a.topDoctors} />
          </div>
        </Card>
      </div>
    </div>
  );
}
