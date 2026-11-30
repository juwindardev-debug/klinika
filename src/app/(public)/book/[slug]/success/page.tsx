import Link from "next/link";

export const metadata = { title: "Booking berhasil" };

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ appt?: string; t?: string; d?: string; s?: string; doc?: string }>;
}) {
  const sp = await searchParams;

  return (
    <div className="min-h-dvh bg-[var(--color-background)]">
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--color-success)]/15 text-2xl text-[var(--color-success)]">
          ✓
        </div>
        <h1 className="mt-5 font-[family-name:var(--font-display)] text-2xl font-bold">
          Booking berhasil!
        </h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Janji temu Anda telah tercatat. Kami akan mengirimkan pengingat sebelum jadwal.
        </p>

        <div className="mt-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-left text-sm">
          <div className="flex justify-between border-b border-[var(--color-border)]/60 py-1.5">
            <span className="text-[var(--color-muted)]">Layanan</span>
            <span className="font-medium">{sp.s || "—"}</span>
          </div>
          <div className="flex justify-between border-b border-[var(--color-border)]/60 py-1.5">
            <span className="text-[var(--color-muted)]">Dokter</span>
            <span className="font-medium">{sp.doc || "—"}</span>
          </div>
          <div className="flex justify-between border-b border-[var(--color-border)]/60 py-1.5">
            <span className="text-[var(--color-muted)]">Tanggal</span>
            <span className="font-medium">{sp.d || "—"}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-[var(--color-muted)]">Jam</span>
            <span className="font-medium tabular-nums">{sp.t || "—"}</span>
          </div>
        </div>

        <Link href="/" className="mt-8 inline-block text-sm font-medium text-[var(--color-brand)] hover:underline">
          Kembali ke beranda
        </Link>
      </main>
    </div>
  );
}
