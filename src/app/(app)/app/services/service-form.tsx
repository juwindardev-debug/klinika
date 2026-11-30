"use client";

import { useActionState } from "react";
import { createServiceAction } from "@/lib/actions/services";
import type { ActionResult } from "@/lib/actions/types";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ServiceForm() {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    createServiceAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label="Nama layanan" htmlFor="svc-name">
        <Input id="svc-name" name="name" required placeholder="Konsultasi Umum" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Durasi (menit)" htmlFor="svc-duration">
          <Input id="svc-duration" name="durationMin" type="number" min={5} max={480} defaultValue={30} required />
        </Field>
        <Field label="Harga (Rp)" htmlFor="svc-price">
          <Input id="svc-price" name="price" type="number" min={0} step={500} defaultValue={150000} required />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4" />
        Aktif
      </label>
      <SubmitButton pendingText="Menyimpan…">Tambah layanan</SubmitButton>
    </form>
  );
}
