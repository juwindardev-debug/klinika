import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getBillingState, listPlans } from "@/lib/services/billing";
import { usageRatio, remaining } from "@/lib/domain/quota";
import { formatIDR, formatDateShort } from "@/lib/utils/format";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { PlanChangeButton, PayInvoiceButton } from "./billing-client";

export const metadata = { title: "Langganan & Billing" };

function UsageBar({ label, current, max }: { label: string; current: number; max: number }) {
  const ratio = usageRatio(current, max);
  const tone =
    ratio >= 1 ? "bg-[var(--color-danger)]" : ratio >= 0.8 ? "bg-[var(--color-warning)]" : "bg-[var(--color-brand)]";
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--color-muted)]">{label}</span>
        <span className="tabular-nums font-medium">
          {current} / {max}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
        <div className={`h-full ${tone}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      <div className="mt-1 text-xs text-[var(--color-muted)]">Sisa: {remaining(current, max)}</div>
    </div>
  );
}

const STATUS_TONE: Record<string, "success" | "brand" | "warning" | "danger" | "neutral"> = {
  active: "success",
  trialing: "brand",
  past_due: "warning",
  canceled: "danger",
};

export default async function BillingPage() {
  const session = await requirePermission("billing:manage");
  const role = session.user.role as Role;
  const canManage = can(role, "billing:manage");
  const tenantId = session.user.tenantId!;

  const [state, planList] = await Promise.all([getBillingState(tenantId), listPlans()]);

  return (
    <div className="space-y-6">
      <PageHeader title="Langganan & Billing" subtitle="Kelola paket, kuota, dan invoice." />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-[var(--color-muted)]">Paket saat ini</div>
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold">
                {state.plan.name}
              </div>
            </div>
            <Badge tone={STATUS_TONE[state.subscription.status] ?? "neutral"}>
              {state.subscription.status}
            </Badge>
          </div>
          <div className="mt-2 text-sm text-[var(--color-muted)]">
            {state.subscription.status === "trialing" && state.subscription.trialEndsAt
              ? `Trial berakhir ${formatDateShort(state.subscription.trialEndsAt)}`
              : state.subscription.currentPeriodEnd
                ? `Periode berakhir ${formatDateShort(state.subscription.currentPeriodEnd)}`
                : null}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <UsageBar label="Staf aktif" current={state.usage.staff} max={state.plan.maxStaff} />
            <UsageBar
              label="Appointment bulan ini"
              current={state.usage.appointmentsThisMonth}
              max={state.plan.maxAppointmentsMonth}
            />
          </div>
        </Card>

        <Card>
          <CardTitle>Catatan</CardTitle>
          <ul className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
            <li>• Pembayaran memakai <strong>provider mock</strong> (tidak ada uang nyata).</li>
            <li>• Alur: pilih paket → invoice dibuat → bayar → webhook mengaktifkan paket.</li>
            <li>• Kuota ditegakkan saat menambah staf / membuat appointment.</li>
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {planList.map((p) => {
          const current = p.code === state.plan.code;
          return (
            <Card key={p.code} className={current ? "ring-2 ring-[var(--color-brand)]" : ""}>
              <div className="flex items-center justify-between">
                <CardTitle>{p.name}</CardTitle>
                {current ? <Badge tone="brand">aktif</Badge> : null}
              </div>
              <div className="mt-2 font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">
                {p.priceCents === 0 ? "Gratis" : `${formatIDR(p.priceCents)}/bln`}
              </div>
              <ul className="mt-3 space-y-1 text-sm text-[var(--color-muted)]">
                <li>• Hingga {p.maxStaff} staf</li>
                <li>• {p.maxAppointmentsMonth.toLocaleString("id-ID")} appointment/bulan</li>
              </ul>
              <div className="mt-4">
                {canManage ? (
                  <PlanChangeButton planCode={p.code} current={current} label={`Pilih ${p.name}`} />
                ) : (
                  <p className="text-xs text-[var(--color-muted)]">Hanya owner dapat mengubah paket.</p>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardTitle>Riwayat invoice ({state.invoices.length})</CardTitle>
        <div className="mt-4">
          {state.invoices.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">Belum ada invoice.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>No. Invoice</TH>
                  <TH>Paket</TH>
                  <TH>Jumlah</TH>
                  <TH>Status</TH>
                  <TH>Tanggal</TH>
                  {canManage ? <TH></TH> : null}
                </TR>
              </THead>
              <TBody>
                {state.invoices.map((inv) => (
                  <TR key={inv.id}>
                    <TD className="font-mono text-xs">{inv.number}</TD>
                    <TD>{inv.planCode ?? "—"}</TD>
                    <TD className="tabular-nums">{formatIDR(inv.amountCents)}</TD>
                    <TD>
                      <Badge tone={inv.status === "paid" ? "success" : inv.status === "open" ? "warning" : "neutral"}>
                        {inv.status}
                      </Badge>
                    </TD>
                    <TD className="text-[var(--color-muted)]">{formatDateShort(inv.issuedAt)}</TD>
                    {canManage ? (
                      <TD>
                        {inv.status === "open" ? <PayInvoiceButton invoiceId={inv.id} /> : null}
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
  );
}
