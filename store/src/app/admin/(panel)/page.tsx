import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import SalesChart, { type SalesDay } from "@/components/admin/sales-chart";
import { PageHeader, Skeleton, StatusBadge, formatDate } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatINR, formatRupees, toPaise } from "@/lib/money";

export const metadata: Metadata = { title: "Dashboard" };

// An order counts as a sale unless it was cancelled/refunded or is an online order still awaiting payment.
const isSale = () => sql`o.order_status not in ('cancelled', 'refunded') and (o.payment_method = 'cod' or o.payment_status = 'paid')`;

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Today at a glance. All figures update live from the database." />
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await requireAdmin();
  const [[stats], days, recent, low, top] = await Promise.all([
    sql<{ products: number; active_products: number; categories: number; orders: number; customers: number; pending: number; low: number;
          today_rev: string; today_orders: number; month_rev: string; month_orders: number; all_rev: string }[]>`
      select (select count(*)::int from products) as products,
             (select count(*)::int from products where status = 'active') as active_products,
             (select count(*)::int from categories where parent_category_id is null) as categories,
             (select count(*)::int from orders) as orders,
             (select count(*)::int from customers) as customers,
             (select count(*)::int from orders where order_status = 'pending') as pending,
             (select count(*)::int from products where status = 'active' and stock_quantity <= low_stock_threshold) as low,
             (select coalesce(sum(total_amount), 0)::text from orders o where ${isSale()}
                and (o.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date) as today_rev,
             (select count(*)::int from orders o where (o.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date) as today_orders,
             (select coalesce(sum(total_amount), 0)::text from orders o where ${isSale()}
                and date_trunc('month', o.created_at at time zone 'Asia/Kolkata') = date_trunc('month', now() at time zone 'Asia/Kolkata')) as month_rev,
             (select count(*)::int from orders o where ${isSale()}
                and date_trunc('month', o.created_at at time zone 'Asia/Kolkata') = date_trunc('month', now() at time zone 'Asia/Kolkata')) as month_orders,
             (select coalesce(sum(total_amount), 0)::text from orders o where ${isSale()}) as all_rev`,
    sql<{ day: Date; revenue: string; orders: number }[]>`
      with d as (
        select generate_series((now() at time zone 'Asia/Kolkata')::date - 13, (now() at time zone 'Asia/Kolkata')::date, interval '1 day')::date as day
      )
      select d.day, coalesce(sum(o.total_amount) filter (where ${isSale()}), 0)::text as revenue,
             (count(o.id) filter (where ${isSale()}))::int as orders
        from d left join orders o on (o.created_at at time zone 'Asia/Kolkata')::date = d.day
       group by d.day order by d.day`,
    sql<{ id: number; order_number: string; shipping_name: string; total_amount: string; order_status: string; payment_status: string; created_at: Date }[]>`
      select id, order_number, shipping_name, total_amount, order_status, payment_status, created_at from orders order by created_at desc limit 8`,
    sql<{ id: number; name: string; stock_quantity: number; low_stock_threshold: number }[]>`
      select id, name, stock_quantity, low_stock_threshold from products
       where status = 'active' and stock_quantity <= low_stock_threshold order by stock_quantity, name limit 6`,
    sql<{ product_id: number; product_name: string; qty: number; revenue: string }[]>`
      select i.product_id, max(i.product_name) as product_name, sum(i.quantity)::int as qty, sum(i.total_price)::text as revenue
        from order_items i join orders o on o.id = i.order_id
       where ${isSale()} and o.created_at > now() - interval '30 days' and i.product_id is not null
       group by i.product_id order by qty desc limit 5`,
  ]);

  const chartDays: SalesDay[] = days.map((d) => ({
    date: d.day.toISOString().slice(0, 10),
    label: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(d.day),
    revenue: toPaise(d.revenue),
    orders: d.orders,
  }));

  const tiles = [
    { label: "Sales today", value: formatRupees(stats.today_rev), note: `${stats.today_orders} order${stats.today_orders === 1 ? "" : "s"} placed today` },
    { label: "Sales this month", value: formatRupees(stats.month_rev), note: `${stats.month_orders} orders` },
    { label: "Total sales", value: formatRupees(stats.all_rev), note: `${stats.orders} orders all time` },
    { label: "Orders to process", value: String(stats.pending), note: "Pending confirmation", href: "/admin/orders?status=pending", alert: stats.pending > 0 },
    { label: "Products", value: String(stats.products), note: `${stats.active_products} active · ${stats.categories} categories`, href: "/admin/products" },
    { label: "Customers", value: String(stats.customers), note: "Accounts and guest buyers", href: "/admin/customers" },
    { label: "Low stock", value: String(stats.low), note: "At or below alert level", href: "/admin/inventory", alert: stats.low > 0 },
  ];

  return (
    <div className="grid gap-6">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => {
          const body = (
            <>
              <p className="text-xs font-medium text-muted">{t.label}</p>
              <p className={`mt-1 text-2xl font-bold tracking-tight ${t.alert ? "text-ember-deep" : ""}`}>{t.value}</p>
              <p className="mt-1 text-xs text-muted">{t.note}</p>
            </>
          );
          return (
            <li key={t.label}>
              {t.href ? (
                <Link href={t.href} className="card block h-full p-4 transition-colors hover:border-[#c9c9d0]">{body}</Link>
              ) : (
                <div className="card h-full p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <SalesChart days={chartDays} />
        </section>
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Best sellers · 30 days</h2>
          </div>
          {top.length === 0 ? (
            <p className="text-sm text-muted">No sales in the last 30 days yet.</p>
          ) : (
            <ol className="grid gap-3">
              {top.map((p, i) => (
                <li key={p.product_id} className="flex items-center gap-3 text-sm">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-canvas text-xs font-bold">{i + 1}</span>
                  <Link href={`/admin/products/${p.product_id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{p.product_name}</Link>
                  <span className="text-muted">{p.qty} sold</span>
                  <span className="w-20 text-right font-semibold">{formatINR(toPaise(p.revenue))}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm underline">All orders</Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">No orders yet. They will appear here the moment a customer checks out.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[560px]">
                <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.order_number}</Link></td>
                      <td>{o.shipping_name}</td>
                      <td>{formatRupees(o.total_amount)}</td>
                      <td><StatusBadge status={o.order_status} /></td>
                      <td className="whitespace-nowrap text-muted">{formatDate(o.created_at, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Low-stock alerts</h2>
            <Link href="/admin/inventory" className="text-sm underline">Inventory</Link>
          </div>
          {low.length === 0 ? (
            <p className="text-sm text-muted">Everything is above its alert level.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {low.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/products/${p.id}`} className="min-w-0 truncate hover:underline">{p.name}</Link>
                  <span className={`badge ${p.stock_quantity === 0 ? "badge-danger" : "badge-warn"}`}>
                    {p.stock_quantity === 0 ? "Out of stock" : `${p.stock_quantity} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}
