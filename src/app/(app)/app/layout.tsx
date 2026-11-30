import { eq } from "drizzle-orm";
import { requireStaffSession } from "@/lib/auth/session";
import { can, type Permission, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { tenants } from "@/lib/db/schema";
import { unreadCount } from "@/lib/services/notifications";
import { AppShell, type NavItem } from "@/components/app/app-shell";

const NAV: { href: string; label: string; perm: Permission }[] = [
  { href: "/app", label: "Dashboard", perm: "analytics:read" },
  { href: "/app/appointments", label: "Appointment", perm: "appointment:read" },
  { href: "/app/patients", label: "Pasien", perm: "patient:read" },
  { href: "/app/services", label: "Layanan", perm: "service:read" },
  { href: "/app/schedules", label: "Jadwal Dokter", perm: "schedule:read" },
  { href: "/app/staff", label: "Staf & Peran", perm: "staff:manage" },
  { href: "/app/billing", label: "Langganan", perm: "billing:manage" },
  { href: "/app/audit", label: "Audit Log", perm: "audit:read" },
  { href: "/app/developer", label: "Developer", perm: "apikey:manage" },
  { href: "/app/notifications", label: "Notifikasi", perm: "appointment:read" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaffSession();
  const role = session.user.role as Role;

  let tenantName = "Organisasi";
  if (session.user.tenantId) {
    const [t] = await db
      .select({ name: tenants.name })
      .from(tenants)
      .where(eq(tenants.id, session.user.tenantId))
      .limit(1);
    tenantName = t?.name ?? tenantName;
  }

  const nav: NavItem[] = NAV.filter((n) => can(role, n.perm)).map((n) => ({
    href: n.href,
    label: n.label,
  }));

  const unread = session.user.tenantId
    ? await unreadCount(session.user.tenantId, session.user.id)
    : 0;

  return (
    <AppShell
      user={{
        name: session.user.name ?? "Pengguna",
        email: session.user.email ?? "",
        role,
      }}
      tenantName={tenantName}
      nav={nav}
      unreadCount={unread}
    >
      {children}
    </AppShell>
  );
}
