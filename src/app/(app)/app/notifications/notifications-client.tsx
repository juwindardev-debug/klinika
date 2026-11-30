"use client";

import { useActionState } from "react";
import { runRemindersAction, markAllReadAction } from "@/lib/actions/notifications";
import type { ActionResult } from "@/lib/actions/types";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function RunRemindersButton() {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    runRemindersAction,
    undefined,
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <SubmitButton size="sm" variant="secondary" pendingText="Memproses…">
        Jalankan reminder (demo)
      </SubmitButton>
      <FormMessage error={state?.error} success={state?.success} />
    </form>
  );
}

export function MarkAllReadButton() {
  return (
    <form action={markAllReadAction}>
      <SubmitButton size="sm" variant="ghost" pendingText="…">
        Tandai semua dibaca
      </SubmitButton>
    </form>
  );
}
