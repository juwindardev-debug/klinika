"use client";

import { useActionState } from "react";
import { updateServiceAction } from "@/lib/actions/services";
import { toggleServiceAction } from "@/lib/actions/services";
import type { ActionResult } from "@/lib/actions/types";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Disclosure } from "@/components/ui/disclosure";

export function ServiceRowActions({
  service,
}: {
  service: { id: string; name: string; durationMin: number; priceCents: number; isActive: boolean };
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    updateServiceAction,
    undefined,
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Disclosure summary="Edit" className="inline-block">
        <form action={formAction} className="w-72 space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
          <FormMessage error={state?.error} success={state?.success} />
          <input type="hidden" name="id" value={service.id} />
          <Field label="Nama" htmlFor={`name-${service.id}`}>
            <Input id={`name-${service.id}`} name="name" defaultValue={service.name} required />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Durasi" htmlFor={`dur-${service.id}`}>
              <Input id={`dur-${service.id}`} name="durationMin" type="number" defaultValue={service.durationMin} required />
            </Field>
            <Field label="Harga (Rp)" htmlFor={`price-${service.id}`}>
              <Input id={`price-${service.id}`} name="price" type="number" defaultValue={service.priceCents / 100} required />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={service.isActive} className="h-4 w-4" />
            Aktif
          </label>
          <SubmitButton size="sm" pendingText="Menyimpan…">Simpan</SubmitButton>
        </form>
      </Disclosure>

      <form action={toggleServiceAction}>
        <input type="hidden" name="id" value={service.id} />
        <input type="hidden" name="isActive" value={service.isActive ? "false" : "true"} />
        <SubmitButton size="sm" variant="secondary" pendingText="…">
          {service.isActive ? "Nonaktifkan" : "Aktifkan"}
        </SubmitButton>
      </form>
    </div>
  );
}
