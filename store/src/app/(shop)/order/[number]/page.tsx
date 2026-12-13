import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import CancelOrder from "@/components/shop/cancel-order";
import PayNow from "@/components/shop/pay-now";
import { formatDate, Skeleton, sp, StatusBadge } from "@/components/ui/misc";
import { getCustomer } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatINR, toPaise } from "@/lib/money";
import { tokensMatch } from "@/lib/orders";
import { razorpayConfigured } from "@/lib/razorpay";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"] as const;
const STEP_LABEL: Record<string, string> = { pending: "Placed", confirmed: "Confirmed", processing: "Packing", shipped: "Shipped", delivered: "Delivered" };

export default function OrderPage({ params, searchParams }: PageProps<"/order/[number]">) {
  return (
    <div className="container-x max-w-4xl py-8 md:py-10">
      <Suspense fallback={<div className="grid gap-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-40 !rounded-3xl" /><Skeleton className="h-64 !rounded-3xl" /></div>}>
        <OrderContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type OrderRow = {
  id: number; order_number: string; access_token: string; created_at: Date; order_status: string; payment_method: "cod" | "online"; payment_status: string;
  subtotal: string; discount: string; shipping_charge: string; tax: string; total_amount: string; tax_inclusive: boolean; coupon_code: string | null;
  shipping_name: string; shipping_phone: string; shipping_email: string; shipping_address_line: string; shipping_city: string; shipping_state: string; shipping_postal_code: string;
  courier_name: string | null; tracking_number: string | null; tracking_url: string | null; customer_notes: string | null; user_id: number | null; just_placed: boolean;
};

async function OrderContent({ params, searchParams }: Pick<PageProps<"/order/[number]">, "params" | "searchParams">) {
  const [{ number }, search, user] = await Promise.all([params, searchParams, getCustomer()]);
  const token = sp(search.t, 64) ?? "";
  const orderNumber = decodeURIComponent(number).toUpperCase().slice(0, 40);
  const [o] = await sql<OrderRow[]>`
    select o.id, o.order_number, o.access_token, o.created_at, o.order_status, o.payment_method, o.payment_status, o.subtotal, o.discount,
           o.shipping_charge, o.tax, o.total_amount, o.tax_inclusive, o.coupon_code, o.shipping_name, o.shipping_phone, o.shipping_email,
           o.shipping_address_line, o.shipping_city, o.shipping_state, o.shipping_postal_code, o.courier_name, o.tracking_number,
           o.tracking_url, o.customer_notes, c.user_id, o.created_at > now() - interval '15 minutes' as just_placed
      from orders o join customers c on c.id = o.customer_id where o.order_number = ${orderNumber}`;
  const isOwner = Boolean(o && user && o.user_id === user.userId);
  // Same response for "doesn't exist" and "not yours", so order numbers can't be probed.
  if (!o || !(isOwner || (token && tokensMatch(o.access_token, token)))) notFound();

  const [items, history, settings] = await Promise.all([
    sql<{ id: number; product_name: string; product_slug: string | null; size: string | null; colour: string | null; image_url: string | null; quantity: number; unit_price: string; total_price: string }[]>`
      select id, product_name, product_slug, size, colour, image_url, quantity, unit_price, total_price from order_items where order_id = ${o.id} order by id`,
    sql<{ to_status: string; note: string | null; created_at: Date }[]>`
      select to_status, note, created_at from order_status_history where order_id = ${o.id} order by created_at, id`,
    getSettings(),
  ]);

  const awaitingPayment = o.payment_method === "online" && o.payment_status === "pending" && o.order_status === "pending";
  const stepIndex = STEPS.indexOf(o.order_status as (typeof STEPS)[number]);
  const justPlaced = o.just_placed;

  return (
    <>
      {justPlaced && !awaitingPayment && o.order_status !== "cancelled" && (
        <div className="mb-8 rounded-3xl bg-ink p-8 text-white">
          <p className="eyebrow !text-ember">Thank you!</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Your order has been placed.</h1>
          <p className="mt-2 text-white/75">
            Order <b className="text-white">{o.order_number}</b>. We&apos;ll keep you posted on {o.shipping_phone}{o.shipping_email ? ` and ${o.shipping_email}` : ""}.
          </p>
          <p className="mt-3 text-sm text-white/60">Bookmark this page to track your order, or use “Track order” with your order number.</p>
        </div>
      )}
      {(!justPlaced || awaitingPayment || o.order_status === "cancelled") && (
        <div className="mb-8">
          <p className="eyebrow">Order</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{o.order_number}</h1>
          <p className="mt-1 text-sm text-muted">Placed {formatDate(o.created_at, true)}</p>
        </div>
      )}

      {awaitingPayment && (
        <div className="mb-8 grid gap-4 rounded-3xl border border-warn/40 bg-warn-soft p-6 sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="font-bold text-warn">Payment pending</p>
            <p className="mt-1 text-sm">Your items are reserved for 30 minutes. Complete the payment of <b>{formatINR(toPaise(o.total_amount))}</b> to confirm the order.</p>
          </div>
          {razorpayConfigured() && <PayNow orderNumber={o.order_number} token={o.access_token} />}
        </div>
      )}

      <section className="card mb-6 p-6" aria-label="Order status">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <StatusBadge status={o.order_status} />
          {!(o.order_status === "cancelled" && o.payment_status === "failed") && <StatusBadge status={o.payment_status} />}
          <span className="text-sm text-muted">{o.payment_method === "cod" ? "Cash on Delivery" : "Online payment"}</span>
        </div>
        {stepIndex >= 0 ? (
          <ol className="grid grid-cols-5 gap-1">
            {STEPS.map((s, i) => (
              <li key={s} className="grid gap-2">
                <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-ember" : "bg-line"}`} />
                <span className={`text-xs ${i <= stepIndex ? "font-semibold" : "text-muted"}`}>{STEP_LABEL[s]}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm">This order was <b>{o.order_status}</b>.{o.order_status === "cancelled" && o.payment_status === "paid" && " Your refund will be processed to the original payment method."}</p>
        )}
        {(o.courier_name || o.tracking_number) && (
          <p className="mt-5 rounded-xl bg-canvas p-4 text-sm">
            Shipped with <b>{o.courier_name ?? "courier"}</b>{o.tracking_number && <> · Tracking no. <b>{o.tracking_number}</b></>}
            {o.tracking_url && <> · <a href={o.tracking_url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Track shipment</a></>}
          </p>
        )}
        {history.length > 0 && (
          <details className="mt-5 text-sm">
            <summary className="cursor-pointer font-semibold">Order history</summary>
            <ul className="mt-3 grid gap-2">
              {history.map((h, i) => (
                <li key={i} className="flex gap-3"><span className="w-40 shrink-0 text-muted">{formatDate(h.created_at, true)}</span><span><b className="capitalize">{h.to_status}</b>{h.note && ` — ${h.note}`}</span></li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <section className="card p-6" aria-labelledby="items-h">
          <h2 id="items-h" className="mb-4 text-lg font-bold">Items</h2>
          <ul className="grid gap-4">
            {items.map((it) => (
              <li key={it.id} className="flex gap-3 text-sm">
                <ProductImage src={it.image_url} alt="" sizes="64px" className="size-16 shrink-0 rounded-lg" />
                <div className="flex-1">
                  <p className="font-semibold">{it.product_slug ? <Link href={`/product/${it.product_slug}`} className="hover:underline">{it.product_name}</Link> : it.product_name}</p>
                  {(it.size || it.colour) && <p className="text-xs text-muted">{[it.size, it.colour].filter(Boolean).join(" / ")}</p>}
                  <p className="text-xs text-muted">{it.quantity} × {formatINR(toPaise(it.unit_price))}</p>
                </div>
                <p className="font-semibold">{formatINR(toPaise(it.total_price))}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-6 grid gap-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(toPaise(o.subtotal))}</dd></div>
            {toPaise(o.discount) > 0 && <div className="flex justify-between text-ok"><dt>Discount{o.coupon_code && ` (${o.coupon_code})`}</dt><dd>−{formatINR(toPaise(o.discount))}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{toPaise(o.shipping_charge) === 0 ? "Free" : formatINR(toPaise(o.shipping_charge))}</dd></div>
            {!o.tax_inclusive && toPaise(o.tax) > 0 && <div className="flex justify-between"><dt>{settings.tax.label}</dt><dd>{formatINR(toPaise(o.tax))}</dd></div>}
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{formatINR(toPaise(o.total_amount))}</dd></div>
            {o.tax_inclusive && toPaise(o.tax) > 0 && <p className="text-xs text-muted">Includes {formatINR(toPaise(o.tax))} {settings.tax.label}</p>}
          </dl>
        </section>
        <aside className="grid content-start gap-6">
          <section className="card p-6 text-sm" aria-labelledby="ship-h">
            <h2 id="ship-h" className="mb-3 text-lg font-bold">Delivery to</h2>
            <p className="font-semibold">{o.shipping_name}</p>
            <p className="whitespace-pre-line">{o.shipping_address_line}</p>
            <p>{o.shipping_city}, {o.shipping_state} {o.shipping_postal_code}</p>
            <p className="mt-2">{o.shipping_phone}</p>
            {o.customer_notes && <p className="mt-3 text-muted">Note: {o.customer_notes}</p>}
          </section>
          <section className="card grid gap-3 p-6 text-sm">
            <h2 className="text-lg font-bold">Need help?</h2>
            {settings.store.phone && <p>Call <a href={`tel:+91${settings.store.phone}`} className="font-semibold underline">+91 {settings.store.phone}</a></p>}
            {settings.store.whatsapp && <p><a href={`https://wa.me/${settings.store.whatsapp}?text=${encodeURIComponent(`Hi, about my order ${o.order_number}`)}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">WhatsApp us</a> with your order number</p>}
            {isOwner && ["pending", "confirmed"].includes(o.order_status) && <CancelOrder orderId={o.id} />}
          </section>
          {isOwner && <Link href="/account/orders" className="text-sm font-semibold hover:underline">← All my orders</Link>}
        </aside>
      </div>
    </>
  );
}
