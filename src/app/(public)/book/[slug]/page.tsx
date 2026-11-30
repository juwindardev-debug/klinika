import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  resolvePublicTenant,
  listPublicServices,
  listPublicDoctors,
} from "@/lib/services/public-booking";
import { jakartaToday } from "@/lib/utils/format";
import { BookingForm } from "./booking-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await resolvePublicTenant(slug);
  return {
    title: tenant ? `Booking — ${tenant.name}` : "Booking",
    description: tenant ? `Buat janji temu online di ${tenant.name}.` : undefined,
  };
}

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await resolvePublicTenant(slug);
  if (!tenant) notFound();

  const [services, doctors] = await Promise.all([
    listPublicServices(tenant.id),
    listPublicDoctors(tenant.id),
  ]);

  return (
    <div className="min-h-dvh bg-[var(--color-background)]">
      <header className="border-b border-[var(--color-border)]">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-6 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-[var(--color-brand)] font-[family-name:var(--font-display)] text-lg font-bold text-[var(--color-brand-foreground)]">
            K
          </span>
          <div>
            <div className="font-[family-name:var(--font-display)] font-semibold leading-tight">
              {tenant.name}
            </div>
            <div className="text-xs text-[var(--color-muted)]">Booking janji temu online</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
          Buat janji temu
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Pilih layanan, jadwal, lalu isi data Anda. Konfirmasi instan.
        </p>

        <div className="mt-6">
          {services.length === 0 || doctors.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
              Booking online belum tersedia untuk klinik ini. Silakan hubungi klinik langsung.
            </div>
          ) : (
            <BookingForm
              slug={slug}
              services={services}
              doctors={doctors}
              defaultDate={jakartaToday()}
            />
          )}
        </div>

        <p className="mt-8 text-center text-xs text-[var(--color-muted)]">
          Powered by Klinika · Juwantara Digital Studio
        </p>
      </main>
    </div>
  );
}
