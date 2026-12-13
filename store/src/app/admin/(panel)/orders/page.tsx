import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, Pagination, StatusBadge, TableSkeleton, formatDate, pageParam, sp } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";
import { likePattern } from "@/lib/sql-helpers";
import { ORDER_STATUSES } from "@/lib/validation";

export const metadata: Metadata = { title: "Orders" };
const PER_PAGE = 25;

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <PageHeader title="Orders" subtitle="Newest first. Click an order to update its status, tracking or refund." />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <OrdersTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrdersTable({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const q = sp(params.q, 80)?.trim();
  const status = (ORDER_STATUSES as readonly string[]).includes(sp(params.status) ?? "") ? sp(params.status)! : null;
  const payment = ["cod", "online", "paid", "pending", "refunded"].includes(sp(params.payment) ?? "") ? sp(params.payment)! : null;
  const page = pageParam(params.page);

  const rows = await sql<{ id: number; order_number: string; created_at: Date; shipping_name: string; shipping_phone: string; shipping_city: string;
    total_amount: string; payment_method: string; payment_status: string; order_status: string; items: number; total: number }[]>`
    select o.id, o.order_number, o.created_at, o.shipping_name, o.shipping_phone, o.shipping_city, o.total_amount,
           o.payment_method, o.payment_status, o.order_status,
           (select coalesce(sum(quantity), 0)::int from order_items i where i.order_id = o.id) as items,
           count(*) over ()::int as total
      from orders o
     where true
       ${q ? sql`and (o.order_number ilike ${likePattern(q)} or o.shipping_name ilike ${likePattern(q)} or o.shipping_phone ilike ${likePattern(q)} or o.shipping_email ilike ${likePattern(q)})` : sql``}
       ${status ? sql`and o.order_status = ${status}` : sql``}
       ${payment === "cod" || payment === "online" ? sql`and o.payment_method = ${payment}` : payment ? sql`and o.payment_status = ${payment}` : sql``}
     order by o.created_at desc, o.id desc
     limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  const total = rows[0]?.total ?? 0;

  return (
    <div className="grid gap-4">
      <form className="card grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]" role="search">
        <input name="q" defaultValue={q} className="input" placeholder="Order no., name, phone or email" aria-label="Search orders" />
        <select name="status" defaultValue={status ?? ""} className="select" aria-label="Order status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="payment" defaultValue={payment ?? ""} className="select" aria-label="Payment">
          <option value="">Any payment</option>
          <option value="cod">Cash on delivery</option>
          <option value="online">Online</option>
          <option value="paid">Paid</option>
          <option value="pending">Payment pending</option>
          <option value="refunded">Refunded</option>
        </select>
        <button className="btn btn-primary">Filter</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="No orders found">{q || status || payment ? <Link href="/admin/orders" className="underline">Clear filters</Link> : "Orders will appear here as soon as customers check out."}</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table min-w-[820px]">
            <thead>
              <tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.order_number}</Link></td>
                  <td className="whitespace-nowrap text-muted">{formatDate(o.created_at, true)}</td>
                  <td><p className="font-medium">{o.shipping_name}</p><p className="text-xs text-muted">{o.shipping_phone} · {o.shipping_city}</p></td>
                  <td>{o.items}</td>
                  <td className="font-semibold">{formatRupees(o.total_amount)}</td>
                  <td><span className="text-xs uppercase text-muted">{o.payment_method}</span> <StatusBadge status={o.payment_status} /></td>
                  <td><StatusBadge status={o.order_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted">{total} order{total === 1 ? "" : "s"}</p>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/admin/orders" params={{ q, status: status ?? undefined, payment: payment ?? undefined }} />
    </div>
  );
}
