import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import CheckoutForm from "@/components/shop/checkout-form";
import { TotalsTable } from "@/components/shop/order-summary";
import { Skeleton } from "@/components/ui/misc";
import { getCustomer } from "@/lib/auth/dal";
import { readCart, readCoupon } from "@/lib/cart";
import { sql } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { quoteCart } from "@/lib/orders";
import { razorpayConfigured } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-x py-8 md:py-10">
      <h1 className="mb-8 text-3xl font-bold tracking-tight md:text-4xl">Checkout</h1>
      <Suspense fallback={<div className="grid gap-8 lg:grid-cols-[1fr_400px]"><Skeleton className="h-[600px] !rounded-3xl" /><Skeleton className="h-80 !rounded-3xl" /></div>}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  const [lines, code, user] = await Promise.all([readCart(), readCoupon(), getCustomer()]);
  if (lines.length === 0) redirect("/cart");
  const { items, totals, settings } = await quoteCart(lines, code);
  if (items.length === 0 || items.some((i) => i.problem)) redirect("/cart");

  const addresses = user
    ? await sql<{ id: number; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string; is_default: boolean }[]>`
        select a.id, a.label, a.full_name, a.phone, a.address_line, a.city, a.state, a.postal_code, a.is_default
          from addresses a join customers c on c.id = a.customer_id
         where c.user_id = ${user.userId} order by a.is_default desc, a.updated_at desc`
    : [];

  const pay = settings.payments;
  const codLimit = pay.cod_max_order > 0 ? pay.cod_max_order * 100 : Infinity;
  const codAvailable = pay.cod_enabled && totals.total <= codLimit;
  const onlineAvailable = pay.online_enabled && razorpayConfigured();

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_400px]">
      <div>
        {!user && (
          <p className="mb-6 rounded-2xl bg-canvas p-4 text-sm">
            Have an account? <Link href="/login?next=/checkout" className="font-semibold underline">Sign in</Link> for saved addresses and order history — or continue as a guest.
          </p>
        )}
        {pay.cod_enabled && totals.total > codLimit && (
          <p className="mb-6 rounded-2xl bg-warn-soft p-4 text-sm text-warn">Cash on Delivery is available for orders up to ₹{pay.cod_max_order}.</p>
        )}
        <CheckoutForm
          defaults={{ name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "" }}
          addresses={addresses}
          signedIn={Boolean(user)}
          codAvailable={codAvailable}
          codNote={null}
          onlineAvailable={onlineAvailable}
          couponCode={totals.coupon?.code ?? null}
          totalLabel={formatINR(totals.total)}
        />
      </div>
      <aside className="card grid gap-5 p-6 lg:sticky lg:top-36" aria-label="Order summary">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Order summary</h2>
          <Link href="/cart" className="text-sm font-semibold hover:underline">Edit cart</Link>
        </div>
        <ul className="grid max-h-80 gap-3 overflow-y-auto">
          {items.map((it) => (
            <li key={`${it.line.productId}-${it.line.variantId ?? 0}`} className="flex gap-3 text-sm">
              <div className="relative shrink-0">
                <ProductImage src={it.product?.image_url} alt="" sizes="56px" className="size-14 rounded-lg" />
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-bold leading-5 text-white">{it.line.quantity}</span>
              </div>
              <div className="flex-1">
                <p className="font-medium leading-snug">{it.product?.name}</p>
                {it.variant && <p className="text-xs text-muted">{[it.variant.size, it.variant.colour].filter(Boolean).join(" / ")}</p>}
              </div>
              <p className="font-semibold">{formatINR(it.lineTotal)}</p>
            </li>
          ))}
        </ul>
        {code && totals.couponError && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">Coupon {code} not applied: {totals.couponError}</p>}
        <TotalsTable totals={totals} taxLabel={settings.tax.label} taxRate={settings.tax.rate} />
      </aside>
    </div>
  );
}
