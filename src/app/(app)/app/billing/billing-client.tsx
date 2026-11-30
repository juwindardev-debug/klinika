"use client";

import { useActionState } from "react";
import { changePlanAction, payInvoiceAction, type PlanResult } from "@/lib/actions/billing";
import type { ActionResult } from "@/lib/actions/types";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function PlanChangeButton({
  planCode,
  current,
  label,
}: {
  planCode: string;
  current: boolean;
  label: string;
}) {
  const [state, formAction] = useActionState<PlanResult, FormData>(
    changePlanAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="planCode" value={planCode} />
      <SubmitButton
        className="w-full"
        variant={current ? "secondary" : "primary"}
        disabled={current}
        pendingText="Memproses…"
      >
        {current ? "Paket aktif" : label}
      </SubmitButton>
      <FormMessage error={state?.error} success={state?.success} />
    </form>
  );
}

export function PayInvoiceButton({ invoiceId }: { invoiceId: string }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(
    payInvoiceAction,
    undefined,
  );
  return (
    <form action={formAction} className="space-y-1">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <SubmitButton size="sm" pendingText="Memproses…">
        Bayar (mock)
      </SubmitButton>
      <FormMessage error={state?.error} success={state?.success} />
    </form>
  );
}
