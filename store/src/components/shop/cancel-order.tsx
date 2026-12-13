"use client";

import { cancelMyOrder } from "@/app/(shop)/_actions/account";
import { FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export default function CancelOrder({ orderId }: { orderId: number }) {
  const { state, pending, onSubmit } = useActionForm(cancelMyOrder);
  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <input type="hidden" name="order_id" value={orderId} />
      <SubmitButton pending={pending} className="btn btn-danger btn-sm" confirm="Cancel this order? Items will be released and this can't be undone.">
        Cancel order
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
