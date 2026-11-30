"use client";

import { useActionState, useEffect, useState } from "react";
import { createAppointmentAction } from "@/lib/actions/appointments";
import type { ActionResult } from "@/lib/actions/types";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { cn } from "@/lib/utils";
import { jakartaToday } from "@/lib/utils/format";

interface Option {
  id: string;
  name: string;
}
interface Slot {
  time: string;
  available: boolean;
}

export function AppointmentCreateForm({
  patients,
  doctors,
  services,
  defaultDate,
}: {
  patients: Option[];
  doctors: Option[];
  services: Option[];
  defaultDate: string;
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    createAppointmentAction,
    undefined,
  );

  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState(defaultDate || jakartaToday());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState("");

  useEffect(() => {
    let active = true;
    if (!doctorId || !serviceId || !date) return;
    setLoading(true);
    setTime("");
    fetch(
      `/api/appointments/slots?doctorId=${doctorId}&serviceId=${serviceId}&date=${date}`,
    )
      .then((r) => r.json())
      .then((d: { slots?: Slot[] }) => {
        if (active) setSlots(d.slots ?? []);
      })
      .catch(() => active && setSlots([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [doctorId, serviceId, date]);

  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />

      <Field label="Pasien" htmlFor="ap-patient">
        <Select id="ap-patient" name="patientId" required>
          {patients.length === 0 ? <option value="">Belum ada pasien</option> : null}
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Dokter" htmlFor="ap-doctor">
          <Select
            id="ap-doctor"
            name="doctorId"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            required
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Layanan" htmlFor="ap-service">
          <Select
            id="ap-service"
            name="serviceId"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            required
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Tanggal" htmlFor="ap-date">
        <Input
          id="ap-date"
          name="date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </Field>

      <div>
        <div className="mb-1.5 text-sm font-medium">Pilih slot waktu</div>
        {loading ? (
          <p className="text-sm text-[var(--color-muted)]">Memuat slot…</p>
        ) : slots.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            Tidak ada slot pada tanggal ini (cek jam praktik dokter).
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {slots.map((s) => (
              <button
                type="button"
                key={s.time}
                disabled={!s.available}
                onClick={() => setTime(s.time)}
                className={cn(
                  "rounded-[var(--radius-md)] border px-3 py-1.5 text-sm tabular-nums transition-colors",
                  !s.available && "cursor-not-allowed border-[var(--color-border)] text-[var(--color-muted)] line-through opacity-60",
                  s.available && time === s.time
                    ? "border-[var(--color-brand)] bg-[var(--color-brand)]/10 text-[var(--color-brand)]"
                    : "border-[var(--color-border)] hover:bg-[var(--color-surface)]",
                )}
                aria-pressed={time === s.time}
              >
                {s.time}
              </button>
            ))}
          </div>
        )}
        <input type="hidden" name="time" value={time} />
        {time ? (
          <p className="mt-2 text-xs text-[var(--color-muted)]">Dipilih: {time}</p>
        ) : null}
      </div>

      <SubmitButton className="w-full" pendingText="Menyimpan…">
        Buat appointment
      </SubmitButton>
    </form>
  );
}
