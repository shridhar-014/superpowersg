import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, formatDate, StatusBadge, TableSkeleton } from "@/components/ui/misc";
import { requireCustomer } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatINR, toPaise } from "@/lib/money";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function OrdersPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">My orders</h1>
      <Suspense fallback={<TableSkeleton rows={4} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const user = await requireCustomer("/account/orders");
  const orders = await sql<{ order_number: string; created_at: Date; order_status: string; payment_status: string; total_amount: string; items: number; first_item: string | null }[]>`
    select o.order_number, o.created_at, o.order_status, o.payment_status, o.total_amount,
           (select coalesce(sum(quantity), 0)::int from order_items i where i.order_id = o.id) as items,
           (select product_name from order_items i where i.order_id = o.id order by id limit 1) as first_item
      from orders o join customers c on c.id = o.customer_id
     where c.user_id = ${user.userId}
     order by o.created_at desc limit 100`;
  if (orders.length === 0) {
    return (
      <EmptyState title="No orders yet">
        <p>When you place an order it will appear here.</p>
        <Link href="/shop" className="btn btn-primary mt-4">Start shopping</Link>
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-3">
      {orders.map((o) => (
        <li key={o.order_number}>
          <Link href={`/order/${o.order_number}`} className="card flex flex-wrap items-center justify-between gap-3 p-5 transition-colors hover:border-ink">
            <div>
              <p className="font-bold">{o.order_number}</p>
              <p className="text-sm text-muted">{formatDate(o.created_at)} · {o.items} item{o.items === 1 ? "" : "s"}{o.first_item && ` · ${o.first_item}${o.items > 1 ? " and more" : ""}`}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={o.order_status} />
              <span className="font-bold">{formatINR(toPaise(o.total_amount))}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
