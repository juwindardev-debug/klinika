"use client";

import { useActionState } from "react";
import { registerAction, type ActionState } from "@/lib/actions/auth";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function RegisterForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    registerAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} />

      <Field label="Nama lengkap" htmlFor="name">
        <Input id="name" name="name" required autoComplete="name" placeholder="dr. Nama Anda" />
      </Field>

      <Field label="Nama klinik" htmlFor="orgName">
        <Input id="orgName" name="orgName" required placeholder="Klinik Sehat Bersama" />
      </Field>

      <Field
        label="Slug booking (opsional)"
        htmlFor="slug"
        hint="Dipakai di halaman booking publik: /book/slug-anda"
      >
        <Input id="slug" name="slug" placeholder="sehat-bersama" pattern="[a-z0-9-]*" />
      </Field>

      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="nama@klinik.test" />
      </Field>

      <Field label="Password" htmlFor="password" hint="Minimal 8 karakter.">
        <Input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="new-password"
          minLength={8}
          placeholder="••••••••"
        />
      </Field>

      <SubmitButton className="w-full" pendingText="Membuat akun…">
        Daftarkan klinik & mulai trial
      </SubmitButton>
    </form>
  );
}
