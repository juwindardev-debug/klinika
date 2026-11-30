"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/utils/format";

interface Option {
  id: string;
  name: string;
}
interface ServiceOption extends Option {
  durationMin: number;
  priceCents: number;
}
interface Slot {
  time: string;
  available: boolean;
}

type Step = 1 | 2 | 3;

export function BookingForm({
  slug,
  services,
  doctors,
  defaultDate,
}: {
  slug: string;
  services: ServiceOption[];
  doctors: Option[];
  defaultDate: string;
}) {
  const [step, setStep] = useState<Step>(1);
  const [serviceId, setServiceId] = useState("");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const service = services.find((s) => s.id === serviceId) ?? null;

  useEffect(() => {
    if (step !== 2 || !doctorId || !serviceId || !date) return;
    let active = true;
    setLoading(true);
    setTime("");
    fetch(`/api/public/${slug}/slots?doctorId=${doctorId}&serviceId=${serviceId}&date=${date}`)
      .then((r) => r.json())
      .then((d: { slots?: Slot[] }) => active && setSlots(d.slots ?? []))
      .catch(() => active && setSlots([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [step, slug, doctorId, serviceId, date]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const payload = {
      slug,
      serviceId,
      doctorId,
      date,
      time,
      fullName: String(fd.get("fullName") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
      notes: String(fd.get("notes") ?? ""),
      company: String(fd.get("company") ?? ""),
    };
    if (!time) {
      setError("Pilih slot waktu terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/${slug}/book`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Gagal membuat booking. Coba lagi.");
        setSubmitting(false);
        return;
      }
      window.location.href = `/book/${slug}/success?appt=${data.appointmentId}&t=${encodeURIComponent(
        time,
      )}&d=${encodeURIComponent(date)}&s=${encodeURIComponent(data.serviceName ?? "")}&doc=${encodeURIComponent(
        data.doctorName ?? "",
      )}`;
    } catch {
      setError("Terjadi kesalahan jaringan.");
      setSubmitting(false);
    }
  }

  const stepBadge = (n: Step, label: string) => (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "grid h-6 w-6 place-items-center rounded-full text-xs font-semibold",
          step === n
            ? "bg-[var(--color-brand)] text-[var(--color-brand-foreground)]"
            : step > n
              ? "bg-[var(--color-success)] text-white"
              : "bg-[var(--color-border)] text-[var(--color-muted)]",
        )}
      >
        {step > n ? "✓" : n}
      </span>
      <span className={cn("text-sm", step === n ? "font-semibold" : "text-[var(--color-muted)]")}>
        {label}
      </span>
    </div>
  );

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        {stepBadge(1, "Layanan")}
        {stepBadge(2, "Jadwal")}
        {stepBadge(3, "Data")}
      </div>

      {error ? (
        <div role="alert" className="mb-4 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      ) : null}

      {/* Step 1: service */}
      {step === 1 ? (
        <div className="space-y-3">
          {services.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => {
                setServiceId(s.id);
                setStep(2);
              }}
              className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-3 text-left hover:border-[var(--color-brand)] hover:bg-[var(--color-background)]"
            >
              <span>
                <span className="block font-medium">{s.name}</span>
                <span className="text-xs text-[var(--color-muted)]">{s.durationMin} menit</span>
              </span>
              <span className="text-sm font-medium tabular-nums">{formatIDR(s.priceCents)}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Step 2: schedule */}
      {step === 2 ? (
        <div className="space-y-4">
          <div className="text-sm">
            Layanan: <strong>{service?.name}</strong> · {service?.durationMin} menit
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Dokter</span>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Tanggal</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </label>
          </div>

          <div>
            <div className="mb-1.5 text-sm font-medium">Pilih jam</div>
            {loading ? (
              <p className="text-sm text-[var(--color-muted)]">Memuat slot…</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">Tidak ada slot tersedia pada tanggal ini.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <button
                    type="button"
                    key={s.time}
                    disabled={!s.available}
                    onClick={() => setTime(s.time)}
                    className={cn(
                      "rounded-[var(--radius-md)] border px-3 py-1.5 text-sm tabular-nums",
                      !s.available && "cursor-not-allowed text-[var(--color-muted)] line-through opacity-60",
                      s.available && time === s.time
                        ? "border-[var(--color-brand)] bg-[var(--color-brand)]/10 text-[var(--color-brand)]"
                        : "border-[var(--color-border)] hover:bg-[var(--color-background)]",
                    )}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setStep(1)} className="text-sm text-[var(--color-muted)] hover:underline">
              ← Ubah layanan
            </button>
            <button
              type="button"
              disabled={!time}
              onClick={() => setStep(3)}
              className="rounded-[var(--radius-md)] bg-[var(--color-brand)] px-4 py-2 text-sm font-medium text-[var(--color-brand-foreground)] disabled:opacity-50"
            >
              Lanjut
            </button>
          </div>
        </div>
      ) : null}

      {/* Step 3: details */}
      {step === 3 ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--color-background)] px-4 py-3 text-sm">
            <div className="font-medium">{service?.name}</div>
            <div className="text-[var(--color-muted)]">
              {date} · {time} · {doctors.find((d) => d.id === doctorId)?.name}
            </div>
          </div>

          {/* Honeypot (hidden from humans) */}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Nama lengkap *</span>
            <input name="fullName" required className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Nomor HP *</span>
              <input name="phone" required inputMode="tel" className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Email (opsional)</span>
              <input name="email" type="email" className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm" />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Catatan (opsional)</span>
            <textarea name="notes" rows={2} className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-sm" />
          </label>

          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setStep(2)} className="text-sm text-[var(--color-muted)] hover:underline">
              ← Ubah jadwal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-[var(--radius-md)] bg-[var(--color-accent)] px-5 py-2 text-sm font-medium text-[var(--color-accent-foreground)] disabled:opacity-50"
            >
              {submitting ? "Memproses…" : "Konfirmasi booking"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
