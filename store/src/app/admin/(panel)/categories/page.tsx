import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import { EmptyState, PageHeader, StatusBadge, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Main categories appear in the shop menu; sub-categories help customers narrow down."
        actions={<Link href="/admin/categories/new" className="btn btn-ember">+ Add category</Link>}
      />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <CategoryTree searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CategoryTree({ searchParams }: { searchParams: PageProps<"/admin/categories">["searchParams"] }) {
  await requireAdmin();
  const deleted = Boolean((await searchParams).deleted);
  const rows = await sql<{ id: number; name: string; slug: string; parent_category_id: number | null; status: string; image_url: string | null; sort_order: number; products: number }[]>`
    select c.id, c.name, c.slug, c.parent_category_id, c.status, c.image_url, c.sort_order,
           (select count(*)::int from products p where p.category_id = c.id or p.subcategory_id = c.id) as products
      from categories c order by c.sort_order, c.name`;
  const top = rows.filter((r) => r.parent_category_id === null);

  return (
    <div className="grid gap-4">
      {deleted && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Category deleted.</p>}
      {top.length === 0 ? (
        <EmptyState title="No categories yet">Create your first category, e.g. Cricket or Football.</EmptyState>
      ) : (
        <ul className="grid gap-3">
          {top.map((c) => {
            const subs = rows.filter((r) => r.parent_category_id === c.id);
            return (
              <li key={c.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <ProductImage src={c.image_url} alt="" sizes="56px" className="size-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/categories/${c.id}`} className="text-lg font-semibold hover:underline">{c.name}</Link>
                    <p className="text-sm text-muted">/{c.slug} · {c.products} product{c.products === 1 ? "" : "s"} · order {c.sort_order}</p>
                  </div>
                  <StatusBadge status={c.status} />
                  <Link href={`/admin/categories/${c.id}`} className="btn btn-ghost btn-sm">Edit</Link>
                  <Link href={`/admin/categories/new?parent=${c.id}`} className="btn btn-ghost btn-sm">+ Sub-category</Link>
                </div>
                {subs.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                    {subs.map((s) => (
                      <li key={s.id}>
                        <Link href={`/admin/categories/${s.id}`} className={`badge hover:bg-line ${s.status === "inactive" ? "opacity-60" : ""}`}>
                          {s.name} <span className="text-muted">({s.products})</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
