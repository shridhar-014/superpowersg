import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteCoupon, toggleCoupon } from "@/app/admin/_actions/content";
import { CouponForm, type CouponData } from "@/components/admin/content-forms";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader, StatusBadge, TableSkeleton, formatDate } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";

export const metadata: Metadata = { title: "Coupons" };

const istDate = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : null);

export default function CouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes customers can enter in the cart or at checkout." />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <Coupons searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Coupons({ searchParams }: { searchParams: PageProps<"/admin/coupons">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const editId = Number(params.edit) || null;
  const rows = await sql<{ id: number; code: string; description: string | null; discount_type: string; discount_value: string; min_order_amount: string;
    max_discount: string | null; usage_limit: number | null; used_count: number; starts_at: Date | null; expiry_date: Date | null; status: string }[]>`
    select * from coupons order by status, created_at desc`;
  const editing = rows.find((r) => r.id === editId);
  const formData: CouponData | undefined = editing
    ? { ...editing, starts_at: istDate(editing.starts_at), expiry_date: istDate(editing.expiry_date) }
    : undefined;
  const now = new Date();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <section className="grid content-start gap-3">
        {params.saved && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Coupon saved.</p>}
        <div className="card overflow-x-auto">
          <table className="table min-w-[700px]">
            <thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Used</th><th>Valid</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => {
                const expired = c.expiry_date && c.expiry_date < now;
                return (
                  <tr key={c.id}>
                    <td><p className="font-mono font-semibold">{c.code}</p>{c.description && <p className="text-xs text-muted">{c.description}</p>}</td>
                    <td>{c.discount_type === "percentage" ? `${Number(c.discount_value)}%` : formatRupees(c.discount_value)}{c.max_discount && <span className="text-xs text-muted"> (max {formatRupees(c.max_discount)})</span>}</td>
                    <td>{Number(c.min_order_amount) ? formatRupees(c.min_order_amount) : "—"}</td>
                    <td>{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td>
                    <td className="text-xs text-muted">
                      {c.starts_at ? formatDate(c.starts_at) : "Now"} → {c.expiry_date ? formatDate(c.expiry_date) : "No expiry"}
                      {expired && <span className="badge badge-danger ml-1">Expired</span>}
                    </td>
                    <td><StatusBadge status={c.status} /></td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Link className="btn btn-ghost btn-sm" href={`/admin/coupons?edit=${c.id}`}>Edit</Link>
                        <form action={toggleCoupon}><input type="hidden" name="id" value={c.id} /><SubmitButton className="btn btn-ghost btn-sm">{c.status === "active" ? "Disable" : "Enable"}</SubmitButton></form>
                        <form action={deleteCoupon}><input type="hidden" name="id" value={c.id} /><SubmitButton className="btn btn-danger btn-sm" confirm={`Delete coupon ${c.code}? Past orders keep the discount they received.`}>Delete</SubmitButton></form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={7} className="text-center text-muted">No coupons yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card content-start p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{editing ? `Edit ${editing.code}` : "New coupon"}</h2>
          {editing && <Link href="/admin/coupons" className="text-sm underline">Cancel</Link>}
        </div>
        <CouponForm coupon={formData} />
      </section>
    </div>
  );
}
