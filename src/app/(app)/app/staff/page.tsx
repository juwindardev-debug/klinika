import { requirePermission } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listStaff } from "@/lib/data/dashboard";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InviteForm } from "./invite-form";

export const metadata = { title: "Staf & Peran" };

export default async function StaffPage() {
  const session = await requirePermission("staff:manage");
  const role = session.user.role as Role;
  const staff = await listStaff(session.user.tenantId!);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
          Staf & Peran
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          Kelola anggota tim klinik dan hak aksesnya.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardTitle>Anggota tim ({staff.length})</CardTitle>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-left text-[var(--color-muted)]">
                    <th className="py-2 pr-3 font-medium">Nama</th>
                    <th className="py-2 pr-3 font-medium">Email</th>
                    <th className="py-2 pr-3 font-medium">Peran</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((m) => (
                    <tr key={m.membershipId} className="border-b border-[var(--color-border)]/60">
                      <td className="py-2.5 pr-3 font-medium">{m.name}</td>
                      <td className="py-2.5 pr-3 text-[var(--color-muted)]">{m.email}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={m.role === "owner" ? "brand" : "neutral"}>{m.role}</Badge>
                      </td>
                      <td className="py-2.5">
                        <Badge tone={m.status === "active" ? "success" : "warning"}>
                          {m.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div>
          <Card>
            <CardTitle>Undang staf</CardTitle>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Buat tautan undangan (pengiriman email disimulasikan pada demo ini).
            </p>
            <div className="mt-4">
              <InviteForm canInviteAdmin={can(role, "org:manage")} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
