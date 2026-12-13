import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteProduct, setProductStatus } from "@/app/admin/_actions/products";
import { ProductImage } from "@/components/product-image";
import { SubmitButton } from "@/components/ui/form";
import { EmptyState, PageHeader, Pagination, StatusBadge, TableSkeleton, pageParam, sp } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { formatRupees } from "@/lib/money";
import { likePattern } from "@/lib/sql-helpers";

export const metadata: Metadata = { title: "Products" };

const PER_PAGE = 20;

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Everything listed here is what customers see in the shop."
        actions={
          <Link href="/admin/products/new" className="btn btn-ember">
            + Add product
          </Link>
        }
      />
      <Suspense fallback={<TableSkeleton rows={8} />}>
        <ProductTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductTable({ searchParams }: { searchParams: PageProps<"/admin/products">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const q = sp(params.q, 80)?.trim();
  const category = Number(sp(params.category)) || null;
  const status = ["active", "inactive", "draft"].includes(sp(params.status) ?? "") ? sp(params.status)! : null;
  const stock = sp(params.stock);
  const page = pageParam(params.page);

  const categories = await sql<{ id: number; name: string; parent: string | null }[]>`
    select c.id, c.name, p.name as parent from categories c left join categories p on p.id = c.parent_category_id
     order by coalesce(p.sort_order, c.sort_order), coalesce(p.name, c.name), c.parent_category_id nulls first, c.sort_order, c.name`;

  const rows = await sql<{
    id: number; name: string; sku: string; slug: string; price: string; discounted_price: string | null; stock_quantity: number;
    low_stock_threshold: number; status: string; is_featured: boolean; is_bestseller: boolean; category: string; image: string | null;
    variants: number; total: number;
  }[]>`
    select p.id, p.name, p.sku, p.slug, p.price, p.discounted_price, p.stock_quantity, p.low_stock_threshold, p.status,
           p.is_featured, p.is_bestseller, c.name as category,
           (select i.image_url from product_images i where i.product_id = p.id order by i.display_order, i.id limit 1) as image,
           (select count(*)::int from product_variants v where v.product_id = p.id) as variants,
           count(*) over ()::int as total
      from products p join categories c on c.id = p.category_id
     where true
       ${q ? sql`and (p.name ilike ${likePattern(q)} or p.sku ilike ${likePattern(q)} or p.brand ilike ${likePattern(q)})` : sql``}
       ${category ? sql`and (p.category_id = ${category} or p.subcategory_id = ${category})` : sql``}
       ${status ? sql`and p.status = ${status}` : sql``}
       ${stock === "low" ? sql`and p.stock_quantity <= p.low_stock_threshold and p.stock_quantity > 0` : stock === "out" ? sql`and p.stock_quantity = 0` : sql``}
     order by p.updated_at desc, p.id desc
     limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  const total = rows[0]?.total ?? 0;

  return (
    <div className="grid gap-4">
      {params.deleted && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Product deleted.</p>}
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, SKU or brand" className="input" aria-label="Search products" />
        <select name="category" defaultValue={category ?? ""} className="select" aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.parent ? `— ${c.name}` : c.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} className="select" aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="draft">Draft</option>
        </select>
        <select name="stock" defaultValue={stock ?? ""} className="select" aria-label="Stock">
          <option value="">Any stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <button className="btn btn-primary">Filter</button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title={q || category || status || stock ? "No products match these filters" : "No products yet"}>
          {q || category || status || stock ? (
            <Link href="/admin/products" className="underline">
              Clear filters
            </Link>
          ) : (
            "Add your first product to start selling."
          )}
        </EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table min-w-[860px]">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const low = p.stock_quantity <= p.low_stock_threshold;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <ProductImage src={p.image} alt="" sizes="48px" className="size-12 shrink-0 rounded-lg" />
                        <div className="min-w-0">
                          <Link href={`/admin/products/${p.id}`} className="font-semibold hover:underline">
                            {p.name}
                          </Link>
                          <p className="text-xs text-muted">
                            {p.sku}
                            {p.variants > 0 && ` · ${p.variants} variants`}
                            {p.is_featured && " · Featured"}
                            {p.is_bestseller && " · Bestseller"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted">{p.category}</td>
                    <td className="whitespace-nowrap">
                      {p.discounted_price ? (
                        <>
                          <span className="font-semibold">{formatRupees(p.discounted_price)}</span>{" "}
                          <s className="text-xs text-muted">{formatRupees(p.price)}</s>
                        </>
                      ) : (
                        <span className="font-semibold">{formatRupees(p.price)}</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${p.stock_quantity === 0 ? "badge-danger" : low ? "badge-warn" : ""}`}>
                        {p.stock_quantity === 0 ? "Out of stock" : `${p.stock_quantity}${low ? " · low" : ""}`}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Link href={`/admin/products/${p.id}`} className="btn btn-ghost btn-sm">
                          Edit
                        </Link>
                        <form action={setProductStatus}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="status" value={p.status === "active" ? "inactive" : "active"} />
                          <SubmitButton className="btn btn-ghost btn-sm">{p.status === "active" ? "Deactivate" : "Activate"}</SubmitButton>
                        </form>
                        <form action={deleteProduct}>
                          <input type="hidden" name="id" value={p.id} />
                          <SubmitButton
                            className="btn btn-danger btn-sm"
                            confirm={`Delete "${p.name}" permanently?\n\nPast orders keep their copy of the item, but the product, its images and stock history link will be removed. Tip: Deactivate instead to just hide it.`}
                          >
                            Delete
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted">{total} product{total === 1 ? "" : "s"}</p>
      <Pagination
        page={page}
        pages={Math.ceil(total / PER_PAGE)}
        basePath="/admin/products"
        params={{ q, category: category ? String(category) : undefined, status: status ?? undefined, stock }}
      />
    </div>
  );
}
