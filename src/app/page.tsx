import Link from "next/link";

/**
 * Landing page (M0 placeholder).
 * The full marketing page is built in a later milestone; this verifies the
 * design tokens, typography, and build pipeline are wired correctly.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-6 py-16">
      <div className="flex items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-[var(--color-brand)] font-[family-name:var(--font-display)] text-lg font-bold text-[var(--color-brand-foreground)]">
          K
        </span>
        <span className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight">
          Klinika
        </span>
        <span className="ml-2 rounded-full border px-2 py-0.5 text-xs text-[var(--color-muted)]">
          M0 · scaffold
        </span>
      </div>

      <h1 className="mt-10 max-w-3xl font-[family-name:var(--font-display)] text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
        Clinic operations, calmly under control.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-[var(--color-muted)]">
        Klinika is a multi-tenant SaaS platform for small clinics — appointments,
        patients, staff, and billing in one secure, bilingual workspace.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="rounded-[var(--radius-md)] bg-[var(--color-brand)] px-5 py-2.5 font-medium text-[var(--color-brand-foreground)] transition-opacity hover:opacity-90"
        >
          Masuk / Sign in
        </Link>
        <span className="rounded-[var(--radius-md)] border px-5 py-2.5 font-medium text-[var(--color-muted)]">
          Booking publik — segera
        </span>
      </div>

      <p className="mt-12 text-sm text-[var(--color-muted)]">
        Juwantara Digital Studio · Portfolio Project #1 · Klinika
      </p>
    </main>
  );
}
