import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { removeCartLine, removeCoupon } from "@/app/(shop)/_actions/cart";
import { ProductImage } from "@/components/product-image";
import CartQty from "@/components/shop/cart-qty";
import CouponForm from "@/components/shop/coupon-form";
import { TotalsTable } from "@/components/shop/order-summary";
import { SubmitButton } from "@/components/ui/form";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { readCart, readCoupon } from "@/lib/cart";
import { formatINR } from "@/lib/money";
import { quoteCart } from "@/lib/orders";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-x py-8 md:py-10">
      <h1 className="mb-8 text-3xl font-bold tracking-tight md:text-4xl">Your cart</h1>
      <Suspense fallback={<div className="grid gap-4 lg:grid-cols-[1fr_360px]"><Skeleton className="h-64 !rounded-3xl" /><Skeleton className="h-64 !rounded-3xl" /></div>}>
        <CartContent />
      </Suspense>
    </div>
  );
}

async function CartContent() {
  const [lines, code] = await Promise.all([readCart(), readCoupon()]);
  const { items, totals, settings } = await quoteCart(lines, code);
  if (items.length === 0) {
    return (
      <EmptyState title="Your cart is empty">
        <p>Find something you love and it will show up here.</p>
        <Link href="/shop" className="btn btn-primary mt-4">Start shopping</Link>
      </EmptyState>
    );
  }
  const hasProblems = items.some((i) => i.problem);
  const freeAbove = settings.shipping.free_above * 100;
  const goods = totals.subtotal - totals.discount;
  const toFree = freeAbove > 0 && totals.shipping > 0 ? freeAbove - goods : 0;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
      <section aria-label="Cart items">
        <ul className="divide-y divide-line rounded-3xl border border-line">
          {items.map((it) => {
            const option = it.variant ? [it.variant.size, it.variant.colour].filter(Boolean).join(" / ") : null;
            return (
              <li key={`${it.line.productId}-${it.line.variantId ?? 0}`} className="flex gap-4 p-4 sm:p-5">
                <Link href={it.product ? `/product/${it.product.slug}` : "/shop"} className="shrink-0">
                  <ProductImage src={it.product?.image_url} alt={it.product?.name ?? "Product"} sizes="96px" className="size-20 rounded-xl sm:size-24" />
                </Link>
                <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_auto] sm:gap-4">
                  <div className="grid content-start gap-1">
                    <h2 className="font-semibold leading-snug">
                      {it.product ? <Link href={`/product/${it.product.slug}`} className="hover:underline">{it.product.name}</Link> : "Unavailable product"}
                    </h2>
                    {option && <p className="text-sm text-muted">{option}</p>}
                    <p className="text-sm">{formatINR(it.unit)} each</p>
                    {it.problem && <p className="text-sm font-semibold text-ember-deep" role="status">{it.problem}</p>}
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-start">
                    <p className="font-bold">{formatINR(it.lineTotal)}</p>
                    <div className="flex items-center gap-3">
                      {it.product && it.available > 0 && (
                        <CartQty productId={it.line.productId} variantId={it.line.variantId} quantity={it.line.quantity} max={it.available} />
                      )}
                      <form action={removeCartLine}>
                        <input type="hidden" name="product_id" value={it.line.productId} />
                        <input type="hidden" name="variant_id" value={it.line.variantId ?? 0} />
                        <SubmitButton className="text-sm font-medium text-muted underline hover:text-ember-deep">Remove</SubmitButton>
                      </form>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <Link href="/shop" className="mt-4 inline-block text-sm font-semibold hover:underline">← Continue shopping</Link>
      </section>

      <aside className="card grid gap-5 p-6 lg:sticky lg:top-36" aria-label="Order summary">
        <h2 className="text-lg font-bold">Order summary</h2>
        {toFree > 0 && (
          <div className="grid gap-2">
            <p className="text-sm">Add <b>{formatINR(toFree)}</b> more for free delivery.</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
              <div className="h-full rounded-full bg-ember" style={{ width: `${Math.min(100, (goods / freeAbove) * 100)}%` }} />
            </div>
          </div>
        )}
        {totals.coupon ? (
          <form action={removeCoupon} className="flex items-center justify-between rounded-xl bg-ok-soft px-3 py-2 text-sm">
            <span>Coupon <b>{totals.coupon.code}</b> applied</span>
            <SubmitButton className="font-semibold underline">Remove</SubmitButton>
          </form>
        ) : (
          <>
            {code && totals.couponError && (
              <form action={removeCoupon} className="flex items-center justify-between gap-2 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
                <span>{code}: {totals.couponError}</span>
                <SubmitButton className="font-semibold underline">Remove</SubmitButton>
              </form>
            )}
            <CouponForm />
          </>
        )}
        <TotalsTable totals={totals} taxLabel={settings.tax.label} taxRate={settings.tax.rate} />
        {hasProblems ? (
          <p className="rounded-xl bg-ember-soft p-3 text-sm font-medium text-ember-deep">Some items need your attention before checkout — remove them or lower the quantity.</p>
        ) : (
          <Link href="/checkout" className="btn btn-ember !py-3.5">Proceed to checkout</Link>
        )}
      </aside>
    </div>
  );
}
