"use client";

import { useActionState } from "react";
import {
  createApiKeyAction,
  createWebhookAction,
  deleteWebhookAction,
  revokeApiKeyAction,
  deliverWebhooksAction,
  type KeyResult,
  type HookResult,
} from "@/lib/actions/developer";
import type { ActionResult } from "@/lib/actions/types";
import { API_SCOPES } from "@/lib/api/constants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

const EVENTS = ["appointment.created", "appointment.completed", "invoice.paid"] as const;

export function CreateApiKeyForm() {
  const [state, formAction] = useActionState<KeyResult, FormData>(
    createApiKeyAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-3">
      <FormMessage error={state?.error} success={state?.success} />
      {state?.rawKey ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-3">
          <div className="text-xs font-medium">API key (salin sekarang):</div>
          <code className="mt-1 block break-all text-xs">{state.rawKey}</code>
        </div>
      ) : null}
      <Field label="Nama key" htmlFor="key-name">
        <Input id="key-name" name="name" required placeholder="Integrasi POS" />
      </Field>
      <div>
        <div className="mb-1 text-sm font-medium">Scope</div>
        <div className="grid grid-cols-2 gap-1.5">
          {API_SCOPES.map((s) => (
            <label key={s} className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="scopes" value={s} defaultChecked={s.endsWith(":read")} className="h-3.5 w-3.5" />
              {s}
            </label>
          ))}
        </div>
      </div>
      <SubmitButton size="sm" pendingText="Membuat…">Buat API key</SubmitButton>
    </form>
  );
}

export function ApiKeyRowActions({ id, revoked }: { id: string; revoked: boolean }) {
  if (revoked) return <span className="text-xs text-[var(--color-muted)]">revoked</span>;
  return (
    <form action={revokeApiKeyAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton size="sm" variant="secondary" pendingText="…">Revoke</SubmitButton>
    </form>
  );
}

export function CreateWebhookForm() {
  const [state, formAction] = useActionState<HookResult, FormData>(
    createWebhookAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-3">
      <FormMessage error={state?.error} success={state?.success} />
      {state?.secret ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-3">
          <div className="text-xs font-medium">Signing secret (salin sekarang):</div>
          <code className="mt-1 block break-all text-xs">{state.secret}</code>
        </div>
      ) : null}
      <Field label="Endpoint URL" htmlFor="hook-url">
        <Input id="hook-url" name="url" required placeholder="https://example.com/webhooks/klinika" />
      </Field>
      <div>
        <div className="mb-1 text-sm font-medium">Event</div>
        <div className="space-y-1">
          {EVENTS.map((e) => (
            <label key={e} className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="events" value={e} defaultChecked className="h-3.5 w-3.5" />
              {e}
            </label>
          ))}
        </div>
      </div>
      <SubmitButton size="sm" pendingText="Membuat…">Buat webhook</SubmitButton>
    </form>
  );
}

export function DeleteWebhookButton({ id }: { id: string }) {
  return (
    <form action={deleteWebhookAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton size="sm" variant="secondary" pendingText="…">Hapus</SubmitButton>
    </form>
  );
}

export function DeliverWebhooksButton() {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    deliverWebhooksAction,
    undefined,
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <SubmitButton size="sm" variant="secondary" pendingText="Mengirim…">
        Kirim webhook tertunda (demo)
      </SubmitButton>
      <FormMessage error={state?.error} success={state?.success} />
    </form>
  );
}
