"use client";

import { useActionState } from "react";
import { inviteStaffAction, type InviteResult } from "@/lib/actions/staff";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function InviteForm({ canInviteAdmin }: { canInviteAdmin: boolean }) {
  const [state, formAction] = useActionState<InviteResult, FormData>(
    inviteStaffAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />

      {state?.invitePath ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] p-3">
          <div className="text-xs text-[var(--color-muted)]">Tautan undangan (bagikan):</div>
          <code className="mt-1 block break-all text-xs">{state.invitePath}</code>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Email staf" htmlFor="invite-email">
          <Input id="invite-email" name="email" type="email" required placeholder="staf@klinik.test" />
        </Field>
        <Field label="Peran" htmlFor="invite-role">
          <Select id="invite-role" name="role" defaultValue="doctor">
            <option value="doctor">Dokter</option>
            <option value="receptionist">Resepsionis</option>
            {canInviteAdmin ? <option value="admin">Admin</option> : null}
          </Select>
        </Field>
      </div>

      <SubmitButton pendingText="Mengundang…">Buat undangan</SubmitButton>
    </form>
  );
}
