"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";
import { Badge } from "@/components/ui/badge";

export interface NavItem {
  href: string;
  label: string;
}

export interface AppShellProps {
  user: { name: string; email: string; role: string };
  tenantName: string;
  nav: NavItem[];
  unreadCount?: number;
  children: React.ReactNode;
}

export function AppShell({ user, tenantName, nav, unreadCount = 0, children }: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/app" ? pathname === "/app" : pathname.startsWith(href);

  const NavLinks = (
    <nav className="space-y-1" aria-label="Navigasi utama">
      {nav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          className={cn(
            "flex items-center rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors",
            isActive(item.href)
              ? "bg-[var(--color-brand)]/10 text-[var(--color-brand)]"
              : "text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-foreground)]",
          )}
          aria-current={isActive(item.href) ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-[var(--color-background)]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-background)]/90 px-4 backdrop-blur md:px-6">
        <button
          type="button"
          className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] border border-[var(--color-border)] md:hidden"
          aria-label="Buka menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden>☰</span>
        </button>
        <Link href="/app" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-[var(--radius-md)] bg-[var(--color-brand)] text-sm font-bold text-[var(--color-brand-foreground)]">
            K
          </span>
          <span className="font-[family-name:var(--font-display)] font-semibold">Klinika</span>
        </Link>
        <span className="hidden text-sm text-[var(--color-muted)] sm:inline">· {tenantName}</span>

        <div className="ml-auto flex items-center gap-3">
          <Link
            href="/app/notifications"
            className="relative grid h-9 w-9 place-items-center rounded-[var(--radius-md)] border border-[var(--color-border)] hover:bg-[var(--color-surface)]"
            aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ""}`}
          >
            <span aria-hidden>🔔</span>
            {unreadCount > 0 ? (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--color-accent)] px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Link>
          <div className="hidden text-right sm:block">
            <div className="text-sm font-medium leading-tight">{user.name}</div>
            <div className="text-xs text-[var(--color-muted)]">{user.email}</div>
          </div>
          <Badge tone="brand">{user.role}</Badge>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-sm hover:bg-[var(--color-surface)]"
            >
              Keluar
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px]">
        {/* Sidebar (desktop) */}
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 border-r border-[var(--color-border)] p-4 md:block">
          {NavLinks}
        </aside>

        {/* Sidebar (mobile drawer) */}
        {open ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <div
              className="absolute inset-0 bg-black/30"
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <div className="absolute left-0 top-0 h-full w-64 border-r border-[var(--color-border)] bg-[var(--color-background)] p-4">
              {NavLinks}
            </div>
          </div>
        ) : null}

        {/* Content */}
        <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
