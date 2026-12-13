"use client";

import { resetCustomerPassword, saveCustomerNotes } from "@/app/admin/_actions/customers";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export function CustomerNotesForm({ customerId, notes }: { customerId: number; notes: string | null }) {
  const { state, pending, onSubmit } = useActionForm(saveCustomerNotes);
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="customer_id" value={customerId} />
      <FormMessage state={state} />
      <textarea name="notes" className="textarea" maxLength={2000} defaultValue={notes ?? ""} aria-label="Internal notes" placeholder="Only visible to admins, e.g. school contact, bulk-order preferences." />
      <SubmitButton className="btn btn-ghost btn-sm justify-self-start" pending={pending}>Save notes</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ customerId }: { customerId: number }) {
  const { state, pending, onSubmit } = useActionForm(resetCustomerPassword);
  return (
    <form onSubmit={onSubmit} className="grid gap-3" autoComplete="off">
      <input type="hidden" name="customer_id" value={customerId} />
      <FormMessage state={state} />
      <Field label="New password" name="password" type="text" required state={state} hint="8+ characters with a letter and a number." autoComplete="new-password" />
      <SubmitButton className="btn btn-ghost btn-sm justify-self-start" pending={pending} confirm="Set this as the customer's new password and sign them out everywhere?">
        Set new password
      </SubmitButton>
    </form>
  );
}
