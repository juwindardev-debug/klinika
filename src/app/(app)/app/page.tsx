import { requireStaffSession } from "@/lib/auth/session";
import { getDashboardStats } from "@/lib/data/dashboard";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Dashboard" };

const STATUS_TONE: Record<string, "neutral" | "brand" | "success" | "warning" | "danger"> = {
  booked: "neutral",
  confirmed: "brand",
  arrived: "warning",
  in_progress: "brand",
  completed: "success",
  cancelled: "danger",
  no_show: "danger",
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <div className="text-sm text-[var(--color-muted)]">{label}</div>
      <div className="mt-2 font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums">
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
  const stats = await getDashboardStats(session.user.tenantId!);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
          Ringkasan
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          Data operasional klinik Anda — diambil langsung dari database.
        </p>
      </div>

      {forbidden ? (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]"
        >
          Anda tidak memiliki izin untuk mengakses halaman tersebut.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Appointment hari ini" value={String(stats.appointmentsToday)} />
        <Stat
          label="No-show rate (30 hari)"
          value={`${Math.round(stats.noShowRate30d * 100)}%`}
        />
        <Stat label="Pasien baru (30 hari)" value={String(stats.newPatients30d)} />
        <Stat label="Staf aktif" value={String(stats.staffCount)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Distribusi status appointment (30 hari)</CardTitle>
          <div className="mt-4 space-y-2">
            {stats.statusBreakdown.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">Belum ada data.</p>
            ) : (
              stats.statusBreakdown
                .sort((a, b) => b.count - a.count)
                .map((row) => (
                  <div key={row.status} className="flex items-center justify-between">
                    <Badge tone={STATUS_TONE[row.status] ?? "neutral"}>{row.status}</Badge>
                    <span className="text-sm font-medium tabular-nums">{row.count}</span>
                  </div>
                ))
            )}
          </div>
        </Card>

        <Card>
          <CardTitle>Status operasional</CardTitle>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-[var(--color-muted)]">Layanan aktif</dt>
              <dd className="font-medium tabular-nums">{stats.activeServices}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--color-muted)]">Peran Anda</dt>
              <dd className="font-medium capitalize">{session.user.role}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--color-muted)]">Organisasi</dt>
              <dd className="font-medium">{session.user.tenantSlug}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-[var(--color-muted)]">
            Modul Appointment, Pasien, Layanan, Billing & Audit hadir pada milestone
            berikutnya (M2–M4).
          </p>
        </Card>
      </div>
    </div>
  );
}
