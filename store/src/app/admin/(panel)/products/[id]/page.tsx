import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteProduct, deleteProductImage, makePrimaryImage } from "@/app/admin/_actions/products";
import ProductForm, { type CategoryOption, type ProductFormData, type VariantData } from "@/components/admin/product-form";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader, StatusBadge, TableSkeleton, formatDate } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton rows={10} />}>
      <EditProduct params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditProduct({ params, searchParams }: Pick<PageProps<"/admin/products/[id]">, "params" | "searchParams">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const search = await searchParams;
  const created = Boolean(search.created);
  const saved = Boolean(search.saved);

  const [product] = await sql<(ProductFormData & { updated_at: Date })[]>`
    select id, name, slug, sku, short_description, description, category_id, subcategory_id, brand, price, discounted_price,
           stock_quantity, low_stock_threshold, status, is_featured, is_bestseller, meta_title, meta_description, updated_at
      from products where id = ${id}`;
  if (!product) notFound();

  const [categories, variants, images, logs, [{ orders }]] = await Promise.all([
    sql<CategoryOption[]>`select id, name, parent_category_id from categories order by sort_order, name`,
    sql<VariantData[]>`select id, size, colour, sku, price, stock_quantity, is_active from product_variants where product_id = ${id} order by id`,
    sql<{ id: number; image_url: string; display_order: number }[]>`
      select id, image_url, display_order from product_images where product_id = ${id} order by display_order, id`,
    sql<{ id: number; quantity_changed: number; stock_after: number; movement_type: string; remarks: string | null; sku: string | null; created_at: Date }[]>`
      select id, quantity_changed, stock_after, movement_type, remarks, sku, created_at from inventory_logs
       where product_id = ${id} order by created_at desc, id desc limit 8`,
    sql<{ orders: number }[]>`select count(distinct order_id)::int as orders from order_items where product_id = ${id}`,
  ]);

  return (
    <>
      <PageHeader
        title={product.name}
        subtitle={<>SKU {product.sku} · last updated {formatDate(product.updated_at, true)} · <StatusBadge status={product.status} /></>}
        actions={
          <>
            <Link href="/admin/products" className="btn btn-ghost">← All products</Link>
            {product.status === "active" && (
              <Link href={`/product/${product.slug}`} className="btn btn-ghost" target="_blank">View in shop ↗</Link>
            )}
          </>
        }
      />
      {(created || saved) && (
        <p role="status" className="mb-4 rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
          {created ? "Product created." : "Product saved."} Changes are live on the store.
        </p>
      )}

      {images.length > 0 && (
        <section className="card mb-6 p-5">
          <h2 className="mb-3 font-semibold">Current images</h2>
          <ul className="flex flex-wrap gap-4">
            {images.map((img, i) => (
              <li key={img.id} className="w-32">
                <div className="relative aspect-square overflow-hidden rounded-xl bg-canvas">
                  <Image src={img.image_url} alt="" fill sizes="128px" className="object-cover" />
                  {i === 0 && <span className="badge badge-ink absolute left-2 top-2">Main</span>}
                </div>
                <div className="mt-2 flex gap-1">
                  {i > 0 && (
                    <form action={makePrimaryImage}>
                      <input type="hidden" name="image_id" value={img.id} />
                      <SubmitButton className="btn btn-ghost btn-sm !px-2 text-xs">Make main</SubmitButton>
                    </form>
                  )}
                  <form action={deleteProductImage}>
                    <input type="hidden" name="image_id" value={img.id} />
                    <SubmitButton className="btn btn-danger btn-sm !px-2 text-xs" confirm="Delete this image?">Delete</SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ProductForm product={product} variants={variants} categories={categories} key={product.updated_at.toISOString()} />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent stock movements</h2>
            <Link href={`/admin/inventory?product=${id}`} className="text-sm underline">Full history</Link>
          </div>
          {logs.length === 0 ? (
            <p className="text-sm text-muted">No stock movements yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {logs.map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    <span className="capitalize">{l.movement_type}</span> {l.sku && <span className="text-muted">({l.sku})</span>}
                    {l.remarks && <span className="text-muted"> — {l.remarks}</span>}
                  </span>
                  <span className="whitespace-nowrap">
                    <strong className={l.quantity_changed > 0 ? "text-ok" : "text-ember-deep"}>
                      {l.quantity_changed > 0 ? "+" : ""}
                      {l.quantity_changed}
                    </strong>{" "}
                    → {l.stock_after} · <span className="text-muted">{formatDate(l.created_at, true)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card border-[#f3c2b9] p-5">
          <h2 className="font-semibold text-ember-deep">Delete product</h2>
          <p className="mt-1 text-sm text-muted">
            {orders > 0
              ? `This product appears in ${orders} order${orders === 1 ? "" : "s"}. Those orders keep their copy of the item. Consider setting it to Inactive instead.`
              : "This permanently removes the product and its images."}
          </p>
          <form action={deleteProduct} className="mt-4">
            <input type="hidden" name="id" value={product.id} />
            <SubmitButton className="btn btn-danger w-full" confirm={`Delete "${product.name}" permanently? This cannot be undone.`}>
              Delete permanently
            </SubmitButton>
          </form>
        </section>
      </div>
    </>
  );
}
