import Link from "next/link";
import { ProductGrid } from "@/components/shop/product-card";
import AutoSubmitSelect from "@/components/shop/sort-select";
import { EmptyState, Pagination, pageParam, sp } from "@/components/ui/misc";
import { listBrands, listProducts, SORTS, type ListingFilters } from "@/lib/queries/catalog";

type Search = Record<string, string | string[] | undefined>;

/** Parses listing filters from the URL. Everything is validated; junk is ignored. */
export function parseFilters(s: Search): Omit<ListingFilters, "categoryId" | "subcategoryId"> {
  const num = (v: string | undefined) => {
    const n = Number(v);
    return v && Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : undefined;
  };
  const brands = ([] as string[])
    .concat(s.brand ?? [])
    .flatMap((v) => v.split(","))
    .map((b) => b.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 20);
  const sort = sp(s.sort);
  return {
    q: sp(s.q, 80)?.trim() || undefined,
    brands,
    min: num(sp(s.min)),
    max: num(sp(s.max)),
    inStock: sp(s.stock) === "1",
    onSale: sp(s.sale) === "1",
    sort: sort && sort in SORTS ? sort : undefined,
    page: pageParam(s.page),
  };
}

export async function Listing({
  basePath,
  searchParams,
  categoryId,
  subcategoryId,
  subcategories = [],
}: {
  basePath: string;
  searchParams: Search;
  categoryId?: number;
  subcategoryId?: number;
  subcategories?: { name: string; slug: string; active?: boolean }[];
}) {
  const f = parseFilters(searchParams);
  const [{ items, total, pages }, brands] = await Promise.all([
    listProducts({ ...f, categoryId, subcategoryId }),
    listBrands(categoryId),
  ]);
  const params: Record<string, string | undefined> = {
    q: f.q,
    brand: f.brands?.join(",") || undefined,
    min: f.min?.toString(),
    max: f.max?.toString(),
    stock: f.inStock ? "1" : undefined,
    sale: f.onSale ? "1" : undefined,
    sort: f.sort,
  };
  const activeFilters = Boolean(f.brands?.length || f.min !== undefined || f.max !== undefined || f.inStock || f.onSale);

  const filters = (
    <form action={basePath} className="grid gap-6" aria-label="Filter products">
      {f.q && <input type="hidden" name="q" value={f.q} />}
      {f.sort && <input type="hidden" name="sort" value={f.sort} />}
      {subcategories.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-bold">Type</h3>
          <ul className="grid gap-1.5 text-sm">
            {subcategories.map((s) => (
              <li key={s.slug}>
                <Link href={`/category/${s.slug}`} className={`hover:underline ${s.active ? "font-bold" : ""}`} aria-current={s.active ? "page" : undefined}>{s.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <fieldset>
        <legend className="mb-3 text-sm font-bold">Price (₹)</legend>
        <div className="flex items-center gap-2">
          <input name="min" type="number" min={0} inputMode="numeric" placeholder="Min" defaultValue={f.min} className="input !py-2" aria-label="Minimum price" />
          <span className="text-muted">–</span>
          <input name="max" type="number" min={0} inputMode="numeric" placeholder="Max" defaultValue={f.max} className="input !py-2" aria-label="Maximum price" />
        </div>
      </fieldset>
      {brands.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-sm font-bold">Brand</legend>
          <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 text-sm">
            {brands.map((b) => (
              <label key={b.brand} className="flex items-center gap-2">
                <input type="checkbox" name="brand" value={b.brand} defaultChecked={f.brands?.some((x) => x.toLowerCase() === b.brand.toLowerCase())} className="size-4 accent-ink" />
                <span className="flex-1">{b.brand}</span>
                <span className="text-xs text-muted">{b.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="grid gap-2 text-sm">
        <legend className="mb-3 text-sm font-bold">Availability</legend>
        <label className="flex items-center gap-2"><input type="checkbox" name="stock" value="1" defaultChecked={f.inStock} className="size-4 accent-ink" /> In stock only</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="sale" value="1" defaultChecked={f.onSale} className="size-4 accent-ink" /> On offer</label>
      </fieldset>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm flex-1">Apply filters</button>
        {activeFilters && <Link href={f.q ? `${basePath}?q=${encodeURIComponent(f.q)}` : basePath} className="btn btn-ghost btn-sm">Clear</Link>}
      </div>
    </form>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block">{filters}</aside>
      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {total === 0 ? "No products found" : `${total} product${total === 1 ? "" : "s"}`}
            {f.q && <> for “<b className="text-ink">{f.q}</b>”</>}
          </p>
          <div className="flex items-center gap-2">
            <details className="lg:hidden">
              <summary className="btn btn-ghost btn-sm cursor-pointer list-none">Filters{activeFilters ? " •" : ""}</summary>
              <div className="fixed inset-x-0 bottom-0 z-50 max-h-[80vh] overflow-y-auto rounded-t-3xl border-t border-line bg-white p-6 shadow-2xl">{filters}</div>
            </details>
            <form action={basePath}>
              {Object.entries(params).map(([k, v]) => (k !== "sort" && v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
              <AutoSubmitSelect name="sort" label="Sort" defaultValue={f.sort ?? (f.q ? "" : "popular")} options={f.q ? { "": "Best match", ...SORTS } : SORTS} />
              <noscript><button className="btn btn-ghost btn-sm ml-2">Sort</button></noscript>
            </form>
          </div>
        </div>
        {items.length === 0 ? (
          <EmptyState title="No products match">
            {activeFilters || f.q ? (
              <>Try removing some filters or searching for something else. <Link className="font-semibold underline" href="/shop">Browse all products</Link></>
            ) : (
              <>New stock is on its way. <Link className="font-semibold underline" href="/shop">Browse all products</Link></>
            )}
          </EmptyState>
        ) : (
          <ProductGrid products={items} priorityCount={4} />
        )}
        <Pagination page={f.page} pages={pages} basePath={basePath} params={params} />
      </div>
    </div>
  );
}
