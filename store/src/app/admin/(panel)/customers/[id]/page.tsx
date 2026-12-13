import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { setCustomerActive } from "@/app/admin/_actions/customers";
import { CustomerNotesForm, ResetPasswordForm } from "@/components/admin/customer-forms";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader, StatusBadge, TableSkeleton, formatDate } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";

export const metadata: Metadata = { title: "Customer" };

export default function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton rows={8} />}>
      <Customer params={params} />
    </Suspense>
  );
}

async function Customer({ params }: { params: PageProps<"/admin/customers/[id]">["params"] }) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [c] = await sql<{ id: number; name: string; email: string; phone: string | null; notes: string | null; created_at: Date; user_id: number | null; is_active: boolean | null; last_login_at: Date | null }[]>`
    select c.id, c.name, c.email, c.phone, c.notes, c.created_at, c.user_id, u.is_active, u.last_login_at
      from customers c left join users u on u.id = c.user_id where c.id = ${id}`;
  if (!c) notFound();
  const [orders, addresses] = await Promise.all([
    sql<{ id: number; order_number: string; created_at: Date; total_amount: string; order_status: string; payment_status: string }[]>`
      select id, order_number, created_at, total_amount, order_status, payment_status from orders where customer_id = ${id} order by created_at desc`,
    sql<{ id: number; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string; is_default: boolean }[]>`
      select id, label, full_name, phone, address_line, city, state, postal_code, is_default from addresses where customer_id = ${id} order by is_default desc, id`,
  ]);
  const spent = orders.filter((o) => !["cancelled", "refunded"].includes(o.order_status)).reduce((s, o) => s + Number(o.total_amount), 0);

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`${c.user_id ? "Registered" : "Guest"} customer since ${formatDate(c.created_at)}`}
        actions={<Link href="/admin/customers" className="btn btn-ghost">← Customers</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid content-start gap-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Orders ({orders.length}) · {formatRupees(spent.toFixed(2))} spent</h2>
            {orders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.order_number}</Link></td>
                        <td className="text-muted">{formatDate(o.created_at)}</td>
                        <td>{formatRupees(o.total_amount)}</td>
                        <td><StatusBadge status={o.payment_status} /></td>
                        <td><StatusBadge status={o.order_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Saved addresses</h2>
            {addresses.length === 0 ? <p className="text-sm text-muted">None saved.</p> : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => (
                  <li key={a.id} className="rounded-xl border border-line p-3 text-sm">
                    <p className="font-medium">{a.full_name} {a.is_default && <span className="badge badge-ink ml-1">Default</span>}</p>
                    <p className="text-muted">{a.address_line}, {a.city}, {a.state} {a.postal_code}</p>
                    <p className="text-muted">{a.phone}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Internal notes</h2>
            <CustomerNotesForm customerId={c.id} notes={c.notes} />
          </section>
        </div>
        <aside className="grid content-start gap-6">
          <section className="card p-5 text-sm">
            <h2 className="mb-3 font-semibold">Contact</h2>
            <p><a href={`mailto:${c.email}`} className="underline">{c.email}</a></p>
            {c.phone && <p><a href={`tel:+91${c.phone}`} className="underline">{c.phone}</a></p>}
            {c.phone && <p className="mt-2"><a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">WhatsApp</a></p>}
          </section>
          {c.user_id && (
            <section className="card grid gap-4 p-5 text-sm">
              <h2 className="font-semibold">Account</h2>
              <p>Status: <span className={`badge ${c.is_active ? "badge-ok" : "badge-danger"}`}>{c.is_active ? "Active" : "Disabled"}</span></p>
              <p className="text-muted">Last sign-in: {c.last_login_at ? formatDate(c.last_login_at, true) : "never"}</p>
              <form action={setCustomerActive}>
                <input type="hidden" name="customer_id" value={c.id} />
                <input type="hidden" name="active" value={c.is_active ? "false" : "true"} />
                <SubmitButton className={`btn btn-sm ${c.is_active ? "btn-danger" : "btn-ghost"}`} confirm={c.is_active ? "Disable this account? The customer will be signed out and unable to log in." : undefined}>
                  {c.is_active ? "Disable account" : "Re-enable account"}
                </SubmitButton>
              </form>
              <div className="border-t border-line pt-4">
                <h3 className="mb-2 font-semibold">Reset password</h3>
                <ResetPasswordForm customerId={c.id} />
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
