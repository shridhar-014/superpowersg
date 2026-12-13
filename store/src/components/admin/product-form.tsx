"use client";

import { useMemo, useState } from "react";
import { saveProduct } from "@/app/admin/_actions/products";
import { Field, FieldError, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import { resizeImage } from "@/lib/client/resize-image";

export type CategoryOption = { id: number; name: string; parent_category_id: number | null };
export type ProductFormData = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  short_description: string | null;
  description: string | null;
  category_id: number;
  subcategory_id: number | null;
  brand: string | null;
  price: string;
  discounted_price: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  status: string;
  is_featured: boolean;
  is_bestseller: boolean;
  meta_title: string | null;
  meta_description: string | null;
};
export type VariantData = {
  id: number;
  size: string | null;
  colour: string | null;
  sku: string;
  price: string | null;
  stock_quantity: number;
  is_active: boolean;
};

type Row = { key: string; id?: number; size: string; colour: string; sku: string; price: string; stock_quantity: string; is_active: boolean };

const SIZE_SETS: Record<string, string[]> = {
  "S–XXL": ["S", "M", "L", "XL", "XXL"],
  "School 24–38": ["24", "26", "28", "30", "32", "34", "36", "38"],
  "Shoe UK 6–11": ["6", "7", "8", "9", "10", "11"],
};

let keySeq = 0;
const newKey = () => `r${++keySeq}`;

export default function ProductForm({
  product,
  variants: initialVariants = [],
  categories,
}: {
  product?: ProductFormData;
  variants?: VariantData[];
  categories: CategoryOption[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    initialVariants.map((v) => ({
      key: newKey(),
      id: v.id,
      size: v.size ?? "",
      colour: v.colour ?? "",
      sku: v.sku,
      price: v.price ?? "",
      stock_quantity: String(v.stock_quantity),
      is_active: v.is_active,
    })),
  );
  const [categoryId, setCategoryId] = useState<number | "">(product?.category_id ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [price, setPrice] = useState(product?.price ?? "");
  const [sale, setSale] = useState(product?.discounted_price ?? "");
  const [previews, setPreviews] = useState<string[]>([]);

  const { state, pending, onSubmit } = useActionForm(saveProduct, async (fd) => {
    const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
    fd.delete("images");
    for (const f of files) fd.append("images", await resizeImage(f));
    fd.set(
      "variants_json",
      JSON.stringify(
        rows.map((r) => ({
          id: r.id,
          size: r.size,
          colour: r.colour,
          sku: r.sku,
          price: r.price,
          stock_quantity: r.stock_quantity === "" ? 0 : Number(r.stock_quantity),
          is_active: r.is_active,
        })),
      ),
    );
  });

  const topLevel = categories.filter((c) => c.parent_category_id === null);
  const subs = categories.filter((c) => c.parent_category_id === categoryId);
  const discount = useMemo(() => {
    const p = Number(price);
    const s = Number(sale);
    return p > 0 && s > 0 && s < p ? Math.round(((p - s) / p) * 100) : 0;
  }, [price, sale]);
  const variantStock = rows.filter((r) => r.is_active).reduce((n, r) => n + (Number(r.stock_quantity) || 0), 0);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addSizes = (sizes: string[]) =>
    setRows((rs) => [
      ...rs,
      ...sizes
        .filter((s) => !rs.some((r) => r.size === s && r.colour === ""))
        .map((s) => ({ key: newKey(), size: s, colour: "", sku: sku ? `${sku}-${s}`.toUpperCase().replace(/[^A-Z0-9-]/g, "") : "", price: "", stock_quantity: "0", is_active: true })),
    ]);

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_340px]" noValidate>
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="grid content-start gap-6">
        <FormMessage state={state} />

        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Details</h2>
          <Field label="Product name" name="name" required defaultValue={product?.name} state={state} maxLength={160} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU" name="sku" required value={sku} onChange={(e) => setSku(e.target.value.toUpperCase())} state={state} hint="Your stock code, e.g. JPS-FB-001" maxLength={40} />
            <Field label="Brand" name="brand" defaultValue={product?.brand ?? ""} state={state} maxLength={60} />
          </div>
          <Field label="Short description" name="short_description" state={state} hint="One or two lines shown on product cards and search results.">
            <textarea name="short_description" className="textarea !min-h-20" maxLength={300} defaultValue={product?.short_description ?? ""} />
          </Field>
          <Field label="Full description" name="description" state={state}>
            <textarea name="description" className="textarea !min-h-40" maxLength={10000} defaultValue={product?.description ?? ""} />
          </Field>
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Pricing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Original price / MRP (₹)" name="price" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} state={state} />
            <Field
              label="Sale price (₹)"
              name="discounted_price"
              inputMode="decimal"
              value={sale}
              onChange={(e) => setSale(e.target.value)}
              state={state}
              hint={discount ? `Customers see ${discount}% off.` : "Leave empty if not on sale."}
            />
          </div>
        </section>

        <section className="card grid gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Sizes & colours</h2>
              <p className="text-sm text-muted">Add variants if customers must pick a size or colour. Stock is then tracked per variant.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(SIZE_SETS).map(([label, sizes]) => (
                <button key={label} type="button" className="btn btn-ghost btn-sm" onClick={() => addSizes(sizes)}>
                  + {label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setRows((rs) => [...rs, { key: newKey(), size: "", colour: "", sku: "", price: "", stock_quantity: "0", is_active: true }])}
              >
                + Custom
              </button>
            </div>
          </div>
          <FieldError state={state} name="variants" />
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table min-w-[640px]">
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Colour</th>
                    <th>Variant SKU</th>
                    <th>Price override (₹)</th>
                    <th>Stock</th>
                    <th>On sale</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td><input className="input !min-h-9 w-20" aria-label="Size" value={r.size} maxLength={30} onChange={(e) => update(r.key, { size: e.target.value })} /></td>
                      <td><input className="input !min-h-9 w-28" aria-label="Colour" value={r.colour} maxLength={40} onChange={(e) => update(r.key, { colour: e.target.value })} /></td>
                      <td><input className="input !min-h-9 w-40" aria-label="Variant SKU" value={r.sku} maxLength={50} onChange={(e) => update(r.key, { sku: e.target.value.toUpperCase() })} /></td>
                      <td><input className="input !min-h-9 w-28" aria-label="Price override" inputMode="decimal" placeholder="—" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} /></td>
                      <td><input className="input !min-h-9 w-20" aria-label="Stock" type="number" min={0} value={r.stock_quantity} onChange={(e) => update(r.key, { stock_quantity: e.target.value })} /></td>
                      <td className="text-center"><input type="checkbox" aria-label="Available" checked={r.is_active} onChange={(e) => update(r.key, { is_active: e.target.checked })} className="size-4 accent-ink" /></td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            if (r.id && Number(r.stock_quantity) > 0 && !window.confirm(`Remove ${r.size || r.colour}? Its ${r.stock_quantity} units will be written off when you save.`)) return;
                            setRows((rs) => rs.filter((x) => x.key !== r.key));
                          }}
                          aria-label={`Remove variant ${r.size} ${r.colour}`}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Images</h2>
          <p className="text-sm text-muted">JPG, PNG or WebP, up to 8 MB each. Photos are resized and optimised automatically. The first image is the main photo.</p>
          <input
            type="file"
            name="images"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
            onChange={(e) => {
              previews.forEach((u) => URL.revokeObjectURL(u));
              setPreviews(Array.from(e.target.files ?? []).slice(0, 10).map((f) => URL.createObjectURL(f)));
            }}
          />
          <FieldError state={state} name="images" />
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {previews.map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt="" className="size-20 rounded-lg object-cover" />
              ))}
            </div>
          )}
        </section>

        <details className="card p-5">
          <summary className="cursor-pointer font-semibold">Search engine listing (optional)</summary>
          <div className="mt-4 grid gap-4">
            <Field label="URL slug" name="slug" defaultValue={product?.slug ?? ""} state={state} hint="Leave empty to generate from the name, e.g. nivia-storm-football" maxLength={90} />
            <Field label="Page title" name="meta_title" defaultValue={product?.meta_title ?? ""} state={state} maxLength={120} />
            <Field label="Meta description" name="meta_description" state={state}>
              <textarea name="meta_description" className="textarea !min-h-20" maxLength={300} defaultValue={product?.meta_description ?? ""} />
            </Field>
          </div>
        </details>
      </div>

      <aside className="grid content-start gap-6">
        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Visibility</h2>
          <Field label="Status" name="status" state={state}>
            <select name="status" className="select" defaultValue={product?.status ?? "active"}>
              <option value="active">Active — visible in shop</option>
              <option value="inactive">Inactive — hidden</option>
              <option value="draft">Draft — hidden</option>
            </select>
          </Field>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="is_featured" defaultChecked={product?.is_featured} className="size-4 accent-ink" /> Featured on homepage
          </label>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="is_bestseller" defaultChecked={product?.is_bestseller} className="size-4 accent-ink" /> Show in best-sellers
          </label>
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Category</h2>
          <Field label="Main category" name="category_id" required state={state}>
            <select
              name="category_id"
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}
              required
            >
              <option value="">Choose…</option>
              {topLevel.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sub-category" name="subcategory_id" state={state}>
            <select name="subcategory_id" className="select" defaultValue={product?.subcategory_id ?? ""} key={String(categoryId)} disabled={subs.length === 0}>
              <option value="">{subs.length ? "None" : "No sub-categories"}</option>
              {subs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="font-semibold">Inventory</h2>
          {rows.length > 0 ? (
            <>
              <input type="hidden" name="stock_quantity" value="0" />
              <p className="text-sm">
                Total stock across variants: <strong>{variantStock}</strong>
              </p>
            </>
          ) : (
            <Field label="Stock quantity" name="stock_quantity" type="number" min={0} defaultValue={product?.stock_quantity ?? 0} state={state} hint="Changes are recorded in the stock history." />
          )}
          <Field label="Low-stock alert at" name="low_stock_threshold" type="number" min={0} defaultValue={product?.low_stock_threshold ?? 5} state={state} />
        </section>

        <div className="sticky bottom-4 z-10">
          <SubmitButton className="btn btn-ember w-full shadow-lg" pending={pending} pendingText="Saving…">
            {product ? "Save changes" : "Create product"}
          </SubmitButton>
        </div>
      </aside>
    </form>
  );
}
