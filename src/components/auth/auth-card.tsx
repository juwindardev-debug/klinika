import Link from "next/link";
import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full max-w-md">
      <Link href="/" className="mb-8 flex items-center justify-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-[var(--color-brand)] font-[family-name:var(--font-display)] text-lg font-bold text-[var(--color-brand-foreground)]">
          K
        </span>
        <span className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight">
          Klinika
        </span>
      </Link>
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-7 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1.5 text-sm text-[var(--color-muted)]">{subtitle}</p>
        ) : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? (
        <div className="mt-5 text-center text-sm text-[var(--color-muted)]">{footer}</div>
      ) : null}
    </div>
  );
}
