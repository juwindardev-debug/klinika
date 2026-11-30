"use client";

import { useActionState } from "react";
import { createPatientAction, updatePatientAction } from "@/lib/actions/patients";
import type { ActionResult } from "@/lib/actions/types";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function PatientCreateForm() {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    createPatientAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />
      <Field label="Nama lengkap" htmlFor="p-name">
        <Input id="p-name" name="fullName" required placeholder="Nama pasien" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Telepon" htmlFor="p-phone">
          <Input id="p-phone" name="phone" placeholder="08xxxxxxxxxx" />
        </Field>
        <Field label="Tanggal lahir" htmlFor="p-dob">
          <Input id="p-dob" name="dob" type="date" />
        </Field>
      </div>
      <Field label="Email (opsional)" htmlFor="p-email">
        <Input id="p-email" name="email" type="email" placeholder="pasien@email.test" />
      </Field>
      <Field label="Catatan (opsional)" htmlFor="p-notes">
        <Textarea id="p-notes" name="notes" placeholder="Alergi, catatan penting…" />
      </Field>
      <SubmitButton pendingText="Menyimpan…">Tambah pasien</SubmitButton>
    </form>
  );
}

export function PatientEditForm({
  patient,
}: {
  patient: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
    dob: string | null;
    notes: string | null;
  };
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    updatePatientAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage error={state?.error} success={state?.success} />
      <input type="hidden" name="id" value={patient.id} />
      <Field label="Nama lengkap" htmlFor="pe-name">
        <Input id="pe-name" name="fullName" defaultValue={patient.fullName} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Telepon" htmlFor="pe-phone">
          <Input id="pe-phone" name="phone" defaultValue={patient.phone ?? ""} />
        </Field>
        <Field label="Tanggal lahir" htmlFor="pe-dob">
          <Input id="pe-dob" name="dob" type="date" defaultValue={patient.dob ?? ""} />
        </Field>
      </div>
      <Field label="Email" htmlFor="pe-email">
        <Input id="pe-email" name="email" type="email" defaultValue={patient.email ?? ""} />
      </Field>
      <Field label="Catatan" htmlFor="pe-notes">
        <Textarea id="pe-notes" name="notes" defaultValue={patient.notes ?? ""} />
      </Field>
      <SubmitButton pendingText="Menyimpan…">Simpan perubahan</SubmitButton>
    </form>
  );
}
