"use client";

import { applyCoupon } from "@/app/(shop)/_actions/cart";
import { FieldError, SubmitButton, useActionForm } from "@/components/ui/form";

export default function CouponForm() {
  const { state, pending, onSubmit } = useActionForm(applyCoupon);
  return (
    <form onSubmit={onSubmit} className="grid gap-1.5">
      <div className="flex gap-2">
        <label htmlFor="coupon_code" className="sr-only">Coupon code</label>
        <input id="coupon_code" name="coupon_code" placeholder="Coupon code" className="input !py-2 uppercase" maxLength={32} autoComplete="off" aria-invalid={Boolean(state?.errors?.coupon_code) || undefined} />
        <SubmitButton pending={pending} className="btn btn-ghost btn-sm shrink-0">Apply</SubmitButton>
      </div>
      {state && !state.ok && <FieldError state={{ errors: { coupon_code: state.message ?? "Invalid code." } }} name="coupon_code" />}
    </form>
  );
}
