import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import OrderUpdateForm from "@/components/admin/order-update-form";
import { ProductImage } from "@/components/product-image";
import { PageHeader, StatusBadge, TableSkeleton, formatDate } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";
import { STATUS_TRANSITIONS } from "@/lib/orders";
import type { OrderStatus } from "@/lib/validation";

export const metadata: Metadata = { title: "Order" };

export default function AdminOrderPage({ params, searchParams }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton rows={10} />}>
      <OrderDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderDetail({ params, searchParams }: Pick<PageProps<"/admin/orders/[id]">, "params" | "searchParams">) {
  const updated = Boolean((await searchParams).updated);
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [o] = await sql<{
    id: number; order_number: string; created_at: Date; customer_id: number; subtotal: string; discount: string; shipping_charge: string; tax: string;
    total_amount: string; tax_inclusive: boolean; coupon_code: string | null; payment_method: string; payment_status: string; order_status: OrderStatus;
    shipping_name: string; shipping_phone: string; shipping_email: string; shipping_address_line: string; shipping_city: string; shipping_state: string;
    shipping_postal_code: string; customer_notes: string | null; courier_name: string | null; tracking_number: string | null; tracking_url: string | null;
    stock_restored: boolean; registered: boolean;
  }[]>`
    select o.*, (c.user_id is not null) as registered from orders o join customers c on c.id = o.customer_id where o.id = ${id}`;
  if (!o) notFound();

  const [items, payments, history] = await Promise.all([
    sql<{ id: number; product_id: number | null; product_name: string; product_slug: string | null; sku: string; size: string | null; colour: string | null; image_url: string | null; quantity: number; unit_price: string; total_price: string }[]>`
      select id, product_id, product_name, product_slug, sku, size, colour, image_url, quantity, unit_price, total_price from order_items where order_id = ${id} order by id`,
    sql<{ id: number; payment_method: string; provider: string; provider_order_id: string | null; transaction_id: string | null; amount: string; payment_status: string; updated_at: Date }[]>`
      select id, payment_method, provider, provider_order_id, transaction_id, amount, payment_status, updated_at from payments where order_id = ${id} order by id`,
    sql<{ id: number; from_status: string | null; to_status: string; note: string | null; created_at: Date; by: string | null }[]>`
      select h.id, h.from_status, h.to_status, h.note, h.created_at, u.name as by
        from order_status_history h left join users u on u.id = h.created_by where h.order_id = ${id} order by h.created_at, h.id`,
  ]);

  const refundDue = o.payment_status === "paid" && (o.order_status === "cancelled");

  return (
    <>
      {updated && <p role="status" className="mb-4 rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Order updated.</p>}
      <PageHeader
        title={`Order ${o.order_number}`}
        subtitle={<>Placed {formatDate(o.created_at, true)} · <StatusBadge status={o.order_status} /> <StatusBadge status={o.payment_status} /></>}
        actions={<Link href="/admin/orders" className="btn btn-ghost">← All orders</Link>}
      />
      {refundDue && (
        <p role="alert" className="mb-4 rounded-xl bg-ember-soft px-4 py-3 text-sm font-medium text-ember-deep">
          This order was cancelled but the customer paid online. Issue the refund from your Razorpay dashboard, then mark the order as Refunded.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Items</h2>
            <ul className="divide-y divide-line">
              {items.map((it) => (
                <li key={it.id} className="flex items-center gap-4 py-3">
                  <ProductImage src={it.image_url} alt="" sizes="56px" className="size-14 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    {it.product_id ? (
                      <Link href={`/admin/products/${it.product_id}`} className="font-medium hover:underline">{it.product_name}</Link>
                    ) : (
                      <span className="font-medium">{it.product_name} <span className="text-xs text-muted">(product deleted)</span></span>
                    )}
                    <p className="text-xs text-muted">{it.sku}{it.size && ` · Size ${it.size}`}{it.colour && ` · ${it.colour}`}</p>
                  </div>
                  <p className="text-sm text-muted">{it.quantity} × {formatRupees(it.unit_price)}</p>
                  <p className="w-24 text-right font-semibold">{formatRupees(it.total_price)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-1 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatRupees(o.subtotal)}</dd></div>
              {Number(o.discount) > 0 && <div className="flex justify-between"><dt className="text-muted">Discount {o.coupon_code && `(${o.coupon_code})`}</dt><dd>−{formatRupees(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{Number(o.shipping_charge) ? formatRupees(o.shipping_charge) : "Free"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Tax {o.tax_inclusive ? "(included)" : ""}</dt><dd>{formatRupees(o.tax)}</dd></div>
              <div className="mt-2 flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatRupees(o.total_amount)}</dd></div>
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold">History</h2>
            <ol className="grid gap-3 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                  <div>
                    <p><span className="font-medium capitalize">{h.to_status}</span>{h.note && <span className="text-muted"> — {h.note}</span>}</p>
                    <p className="text-xs text-muted">{formatDate(h.created_at, true)}{h.by && ` · ${h.by}`}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Update order</h2>
            <OrderUpdateForm order={o} allowed={STATUS_TRANSITIONS[o.order_status]} key={`${o.order_status}-${o.tracking_number}`} />
          </section>
          <section className="card p-5 text-sm">
            <h2 className="mb-3 font-semibold">Customer</h2>
            <p className="font-medium">{o.shipping_name}</p>
            <p><a className="underline" href={`tel:+91${o.shipping_phone}`}>{o.shipping_phone}</a></p>
            <p><a className="underline" href={`mailto:${o.shipping_email}`}>{o.shipping_email}</a></p>
            <p className="mt-1 text-muted">{o.registered ? "Registered customer" : "Guest checkout"}</p>
            <Link href={`/admin/customers/${o.customer_id}`} className="mt-3 inline-block underline">View customer →</Link>
            <h3 className="mb-1 mt-4 font-semibold">Ship to</h3>
            <address className="not-italic text-muted">
              {o.shipping_address_line}<br />{o.shipping_city}, {o.shipping_state} {o.shipping_postal_code}
            </address>
            {o.customer_notes && (<><h3 className="mb-1 mt-4 font-semibold">Customer note</h3><p className="text-muted">{o.customer_notes}</p></>)}
          </section>
          <section className="card p-5 text-sm">
            <h2 className="mb-3 font-semibold">Payment</h2>
            {payments.map((p) => (
              <dl key={p.id} className="grid gap-1">
                <div className="flex justify-between"><dt className="text-muted">Method</dt><dd>{p.payment_method === "cod" ? "Cash on delivery" : "Online (Razorpay)"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Status</dt><dd><StatusBadge status={p.payment_status} /></dd></div>
                <div className="flex justify-between"><dt className="text-muted">Amount</dt><dd>{formatRupees(p.amount)}</dd></div>
                {p.provider_order_id && <div className="flex justify-between gap-2"><dt className="text-muted">Razorpay order</dt><dd className="truncate">{p.provider_order_id}</dd></div>}
                {p.transaction_id && <div className="flex justify-between gap-2"><dt className="text-muted">Payment ID</dt><dd className="truncate">{p.transaction_id}</dd></div>}
              </dl>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}
