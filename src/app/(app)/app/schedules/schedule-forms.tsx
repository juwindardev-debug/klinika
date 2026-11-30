"use client";

import { useActionState } from "react";
import { createScheduleAction, createDayOffAction } from "@/lib/actions/schedules";
import type { ActionResult } from "@/lib/actions/types";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { WEEKDAYS_ID_LONG } from "@/lib/utils/format";

export function ScheduleForm({ doctors }: { doctors: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    createScheduleAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label="Dokter" htmlFor="sch-doctor">
        <Select id="sch-doctor" name="doctorId" required>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Hari" htmlFor="sch-weekday">
        <Select id="sch-weekday" name="weekday" defaultValue="1">
          {WEEKDAYS_ID_LONG.map((label, idx) => (
            <option key={idx} value={idx}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mulai" htmlFor="sch-start">
          <Input id="sch-start" name="startTime" type="time" defaultValue="09:00" required />
        </Field>
        <Field label="Selesai" htmlFor="sch-end">
          <Input id="sch-end" name="endTime" type="time" defaultValue="17:00" required />
        </Field>
      </div>
      <Field label="Slot (menit)" htmlFor="sch-slot">
        <Input id="sch-slot" name="slotMinutes" type="number" min={10} max={120} defaultValue={30} />
      </Field>
      <SubmitButton pendingText="Menyimpan…">Tambah jam praktik</SubmitButton>
    </form>
  );
}

export function DayOffForm({ doctors }: { doctors: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    createDayOffAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label="Dokter" htmlFor="off-doctor">
        <Select id="off-doctor" name="doctorId" required>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Tanggal" htmlFor="off-date">
        <Input id="off-date" name="date" type="date" required />
      </Field>
      <Field label="Alasan (opsional)" htmlFor="off-reason">
        <Input id="off-reason" name="reason" placeholder="Cuti / seminar" />
      </Field>
      <SubmitButton variant="secondary" pendingText="Menyimpan…">Tambah hari libur</SubmitButton>
    </form>
  );
}
