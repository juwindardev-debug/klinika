"use client";

import { useActionState } from "react";
import {
  updateAppointmentStatusAction,
  rescheduleAppointmentAction,
  addNoteAction,
} from "@/lib/actions/appointments";
import type { ActionResult } from "@/lib/actions/types";
import type { AppointmentStatus } from "@/lib/domain/appointment-status";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Disclosure } from "@/components/ui/disclosure";

const STATUS_LABEL: Partial<Record<AppointmentStatus, string>> = {
  confirmed: "Konfirmasi",
  arrived: "Check-in",
  in_progress: "Mulai",
  completed: "Selesai",
  cancelled: "Batal",
  no_show: "No-show",
};

export interface NoteView {
  id: string;
  content: string;
  authorName: string;
}

export function AppointmentActions({
  appointmentId,
  status,
  allowed,
  canManage,
  canNote,
  notes,
  rescheduleDefaultDate,
}: {
  appointmentId: string;
  status: AppointmentStatus;
  allowed: AppointmentStatus[];
  canManage: boolean;
  canNote: boolean;
  notes: NoteView[];
  rescheduleDefaultDate: string;
}) {
  const [statusState, statusAction] = useActionState<ActionResult, FormData>(
    updateAppointmentStatusAction,
    undefined,
  );
  const [rescheduleState, rescheduleAction] = useActionState<ActionResult, FormData>(
    rescheduleAppointmentAction,
    undefined,
  );
  const [noteState, noteAction] = useActionState<ActionResult, FormData>(
    addNoteAction,
    undefined,
  );

  if (!canManage && !canNote) {
    return notes.length > 0 ? (
      <ul className="space-y-1 text-xs text-[var(--color-muted)]">
        {notes.map((n) => (
          <li key={n.id}>• {n.content}</li>
        ))}
      </ul>
    ) : (
      <span className="text-xs text-[var(--color-muted)]">—</span>
    );
  }

  return (
    <div className="space-y-2">
      {canManage && allowed.length > 0 ? (
        <form action={statusAction} className="flex flex-wrap items-center gap-1.5">
          <input type="hidden" name="appointmentId" value={appointmentId} />
          {allowed.map((st) => (
            <SubmitButton
              key={st}
              name="status"
              value={st}
              size="sm"
              variant={st === "cancelled" || st === "no_show" ? "secondary" : "primary"}
              pendingText="…"
            >
              {STATUS_LABEL[st] ?? st}
            </SubmitButton>
          ))}
          {allowed.includes("cancelled") ? (
            <input
              name="cancelReason"
              placeholder="alasan batal (opsional)"
              className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] px-2 text-xs"
            />
          ) : null}
        </form>
      ) : null}
      <FormMessage error={statusState?.error} />

      {canManage && status !== "completed" && status !== "cancelled" && status !== "no_show" ? (
        <Disclosure summary="Jadwal ulang" className="inline-block">
          <form action={rescheduleAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="appointmentId" value={appointmentId} />
            <Field label="Tanggal" htmlFor={`rs-date-${appointmentId}`}>
              <Input id={`rs-date-${appointmentId}`} name="date" type="date" defaultValue={rescheduleDefaultDate} required />
            </Field>
            <Field label="Jam" htmlFor={`rs-time-${appointmentId}`}>
              <Input id={`rs-time-${appointmentId}`} name="time" type="time" required />
            </Field>
            <SubmitButton size="sm" pendingText="…">Simpan</SubmitButton>
          </form>
          <FormMessage error={rescheduleState?.error} success={rescheduleState?.success} />
        </Disclosure>
      ) : null}

      {canNote ? (
        <Disclosure summary={`Catatan (${notes.length})`} className="inline-block">
          <div className="w-72 space-y-3">
            {notes.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-2">
                    <div className="text-xs text-[var(--color-muted)]">{n.authorName}</div>
                    <div>{n.content}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-muted)]">Belum ada catatan.</p>
            )}
            <form action={noteAction} className="space-y-2">
              <input type="hidden" name="appointmentId" value={appointmentId} />
              <Textarea name="content" placeholder="Tulis catatan kunjungan…" required />
              <SubmitButton size="sm" pendingText="…">Tambah catatan</SubmitButton>
            </form>
            <FormMessage error={noteState?.error} success={noteState?.success} />
          </div>
        </Disclosure>
      ) : null}
    </div>
  );
}
