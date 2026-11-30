"use client";

import { useActionState } from "react";
import { loginAction, type ActionState } from "@/lib/actions/auth";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function LoginForm({ invitedEmail }: { invitedEmail?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    loginAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {invitedEmail ? (
        <FormMessage success={`Undangan diterima. Silakan masuk sebagai ${invitedEmail}.`} />
      ) : null}
      <FormMessage error={state?.error} />

      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={invitedEmail}
          placeholder="nama@klinik.test"
        />
      </Field>

      <Field label="Password" htmlFor="password">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
        />
      </Field>

      <SubmitButton className="w-full" pendingText="Masuk…">
        Masuk
      </SubmitButton>
    </form>
  );
}
