"use client";

import { useTransition } from "react";
import { updateCartLine } from "@/app/(shop)/_actions/cart";
import { Spinner } from "@/components/ui/form";

/** Quantity picker that saves as soon as it changes. */
export default function CartQty({ productId, variantId, quantity, max }: { productId: number; variantId: number | null; quantity: number; max: number }) {
  const [pending, start] = useTransition();
  const top = Math.max(quantity, Math.min(max, 100));
  const options = Array.from({ length: Math.min(top, 30) }, (_, i) => i + 1);
  if (top > 30 && !options.includes(quantity)) options.push(quantity);
  return (
    <form
      action={(fd) => start(() => updateCartLine(fd))}
      className="flex items-center gap-2"
    >
      <input type="hidden" name="product_id" value={productId} />
      <input type="hidden" name="variant_id" value={variantId ?? 0} />
      <label className="sr-only" htmlFor={`qty-${productId}-${variantId ?? 0}`}>Quantity</label>
      <select
        id={`qty-${productId}-${variantId ?? 0}`}
        name="quantity"
        defaultValue={quantity}
        disabled={pending}
        className="select !w-20 !py-1.5"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {options.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      {pending && <Spinner />}
      <noscript><button className="btn btn-ghost btn-sm">Update</button></noscript>
    </form>
  );
}
