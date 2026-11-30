"use client";

import { useActionState } from "react";
import { acceptInviteAction, type ActionState } from "@/lib/actions/auth";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function AcceptForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    acceptInviteAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} />
      <input type="hidden" name="token" value={token} />

      <Field label="Nama lengkap" htmlFor="name">
        <Input id="name" name="name" required placeholder="Nama Anda" />
      </Field>
      <Field label="Password" htmlFor="password" hint="Minimal 8 karakter.">
        <Input id="password" name="password" type="password" required minLength={8} placeholder="••••••••" />
      </Field>

      <SubmitButton className="w-full" pendingText="Bergabung…">
        Terima undangan & buat akun
      </SubmitButton>
    </form>
  );
}
