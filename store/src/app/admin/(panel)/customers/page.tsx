import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, Pagination, TableSkeleton, formatDate, pageParam, sp } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";
import { likePattern } from "@/lib/sql-helpers";

export const metadata: Metadata = { title: "Customers" };
const PER_PAGE = 25;

export default function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone who has an account or has placed an order." />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <CustomersTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CustomersTable({ searchParams }: { searchParams: PageProps<"/admin/customers">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const q = sp(params.q, 80)?.trim();
  const type = sp(params.type);
  const page = pageParam(params.page);
  const rows = await sql<{ id: number; name: string; email: string; phone: string | null; registered: boolean; is_active: boolean | null; orders: number; spent: string; last_order: Date | null; created_at: Date; total: number }[]>`
    select c.id, c.name, c.email, c.phone, (c.user_id is not null) as registered, u.is_active, c.created_at,
           count(o.id)::int as orders,
           coalesce(sum(o.total_amount) filter (where o.order_status not in ('cancelled', 'refunded')), 0)::numeric(12,2)::text as spent,
           max(o.created_at) as last_order,
           count(*) over ()::int as total
      from customers c left join users u on u.id = c.user_id left join orders o on o.customer_id = c.id
     where true
       ${q ? sql`and (c.name ilike ${likePattern(q)} or c.email ilike ${likePattern(q)} or c.phone ilike ${likePattern(q)})` : sql``}
       ${type === "registered" ? sql`and c.user_id is not null` : type === "guest" ? sql`and c.user_id is null` : sql``}
     group by c.id, u.is_active
     order by coalesce(max(o.created_at), c.created_at) desc
     limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  const total = rows[0]?.total ?? 0;
  return (
    <div className="grid gap-4">
      <form className="card grid gap-3 p-4 sm:grid-cols-[2fr_1fr_auto]" role="search">
        <input name="q" defaultValue={q} className="input" placeholder="Name, email or phone" aria-label="Search customers" />
        <select name="type" defaultValue={type ?? ""} className="select" aria-label="Customer type">
          <option value="">All customers</option>
          <option value="registered">With account</option>
          <option value="guest">Guest checkout</option>
        </select>
        <button className="btn btn-primary">Filter</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="No customers found" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table min-w-[760px]">
            <thead><tr><th>Customer</th><th>Phone</th><th>Type</th><th>Orders</th><th>Spent</th><th>Last order</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/customers/${c.id}`} className="font-semibold hover:underline">{c.name}</Link><p className="text-xs text-muted">{c.email}</p></td>
                  <td>{c.phone ?? "—"}</td>
                  <td>{c.registered ? <span className={`badge ${c.is_active ? "badge-ok" : "badge-danger"}`}>{c.is_active ? "Account" : "Disabled"}</span> : <span className="badge">Guest</span>}</td>
                  <td>{c.orders}</td>
                  <td className="font-semibold">{formatRupees(c.spent)}</td>
                  <td className="text-muted">{c.last_order ? formatDate(c.last_order) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted">{total} customer{total === 1 ? "" : "s"}</p>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/admin/customers" params={{ q, type }} />
    </div>
  );
}
