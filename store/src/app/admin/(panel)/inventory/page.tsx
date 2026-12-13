import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import StockAdjustForm, { type StockProduct } from "@/components/admin/stock-adjust-form";
import { PageHeader, Pagination, TableSkeleton, formatDate, pageParam, sp } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Inventory" };
const PER_PAGE = 30;
const TYPES = ["initial", "restock", "sale", "cancellation", "return", "adjustment", "damage"];

export default function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  return (
    <>
      <PageHeader title="Inventory" subtitle="Stock goes down automatically when orders are placed and back up when they are cancelled." />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <Inventory searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Inventory({ searchParams }: { searchParams: PageProps<"/admin/inventory">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const productFilter = Number(sp(params.product)) || null;
  const type = TYPES.includes(sp(params.type) ?? "") ? sp(params.type)! : null;
  const page = pageParam(params.page);

  const [low, products, variants, logs] = await Promise.all([
    sql<{ id: number; name: string; sku: string; label: string | null; stock: number; threshold: number }[]>`
      select p.id, p.name, coalesce(v.sku, p.sku) as sku,
             nullif(concat_ws(' / ', v.size, v.colour), '') as label,
             coalesce(v.stock_quantity, p.stock_quantity) as stock, p.low_stock_threshold as threshold
        from products p left join product_variants v on v.product_id = p.id and v.is_active
       where p.status = 'active' and coalesce(v.stock_quantity, p.stock_quantity) <= p.low_stock_threshold
       order by coalesce(v.stock_quantity, p.stock_quantity), p.name limit 100`,
    sql<{ id: number; name: string; sku: string; stock: number }[]>`select id, name, sku, stock_quantity as stock from products order by name`,
    sql<{ id: number; product_id: number; size: string | null; colour: string | null; stock: number }[]>`
      select id, product_id, size, colour, stock_quantity as stock from product_variants order by product_id, id`,
    sql<{ id: number; product_id: number | null; product_name: string; sku: string | null; quantity_changed: number; stock_after: number; movement_type: string;
          remarks: string | null; order_id: number | null; created_at: Date; by: string | null; total: number }[]>`
      select l.id, l.product_id, l.product_name, l.sku, l.quantity_changed, l.stock_after, l.movement_type, l.remarks, l.order_id, l.created_at,
             u.name as by, count(*) over ()::int as total
        from inventory_logs l left join users u on u.id = l.created_by
       where true ${productFilter ? sql`and l.product_id = ${productFilter}` : sql``} ${type ? sql`and l.movement_type = ${type}` : sql``}
       order by l.created_at desc, l.id desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`,
  ]);

  const stockProducts: StockProduct[] = products.map((p) => ({
    ...p,
    variants: variants.filter((v) => v.product_id === p.id).map((v) => ({ id: v.id, stock: v.stock, label: [v.size, v.colour].filter(Boolean).join(" / ") })),
  }));
  const total = logs[0]?.total ?? 0;

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Low-stock alerts <span className="badge badge-danger ml-1">{low.length}</span></h2>
          {low.length === 0 ? (
            <p className="text-sm text-muted">All active products are above their alert level. 🎉</p>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="table">
                <thead><tr><th>Product</th><th>Stock</th><th>Alert at</th><th /></tr></thead>
                <tbody>
                  {low.map((l) => (
                    <tr key={`${l.sku}`}>
                      <td><p className="font-medium">{l.name}</p><p className="text-xs text-muted">{l.sku}{l.label && ` · ${l.label}`}</p></td>
                      <td><span className={`badge ${l.stock === 0 ? "badge-danger" : "badge-warn"}`}>{l.stock === 0 ? "Out" : l.stock}</span></td>
                      <td className="text-muted">{l.threshold}</td>
                      <td><Link href={`/admin/inventory?product=${l.id}#adjust`} className="btn btn-ghost btn-sm">Restock</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card p-5" id="adjust">
          <h2 className="mb-3 font-semibold">Adjust stock</h2>
          <StockAdjustForm products={stockProducts} initialProduct={productFilter ?? undefined} key={productFilter ?? 0} />
        </section>
      </div>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">Stock movement history</h2>
          <form className="flex flex-wrap gap-2">
            <select name="product" defaultValue={productFilter ?? ""} className="select !w-auto" aria-label="Filter by product">
              <option value="">All products</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select name="type" defaultValue={type ?? ""} className="select !w-auto" aria-label="Filter by movement type">
              <option value="">All movements</option>
              {TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
            <button className="btn btn-primary">Filter</button>
          </form>
        </div>
        <div className="card overflow-x-auto">
          <table className="table min-w-[760px]">
            <thead><tr><th>When</th><th>Product</th><th>Movement</th><th>Change</th><th>Stock after</th><th>Remarks</th><th>By</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-muted">{formatDate(l.created_at, true)}</td>
                  <td><p className="font-medium">{l.product_name}</p><p className="text-xs text-muted">{l.sku}</p></td>
                  <td className="capitalize">{l.movement_type}</td>
                  <td className={`font-semibold ${l.quantity_changed > 0 ? "text-ok" : "text-ember-deep"}`}>{l.quantity_changed > 0 ? "+" : ""}{l.quantity_changed}</td>
                  <td>{l.stock_after}</td>
                  <td className="text-muted">{l.order_id ? <Link className="underline" href={`/admin/orders/${l.order_id}`}>{l.remarks ?? "Order"}</Link> : l.remarks}</td>
                  <td className="text-muted">{l.by ?? (l.order_id ? "Checkout" : "System")}</td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={7} className="text-center text-muted">No stock movements recorded.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/admin/inventory" params={{ product: productFilter ? String(productFilter) : undefined, type: type ?? undefined }} />
      </section>
    </div>
  );
}
