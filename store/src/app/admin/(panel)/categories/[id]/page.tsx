import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CategoryDelete from "@/components/admin/category-delete";
import CategoryForm, { type CategoryFormData } from "@/components/admin/category-form";
import { PageHeader, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Edit category" };

export default function EditCategoryPage({ params, searchParams }: PageProps<"/admin/categories/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton rows={8} />}>
      <EditCategory params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditCategory({ params, searchParams }: Pick<PageProps<"/admin/categories/[id]">, "params" | "searchParams">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const search = await searchParams;
  const created = Boolean(search.created);
  const saved = Boolean(search.saved);
  const [category] = await sql<CategoryFormData[]>`
    select id, name, slug, description, image_url, parent_category_id, status, sort_order from categories where id = ${id}`;
  if (!category) notFound();
  const isSub = category.parent_category_id !== null;

  const [parents, [{ products, subs }], targets] = await Promise.all([
    sql<{ id: number; name: string }[]>`select id, name from categories where parent_category_id is null order by sort_order, name`,
    sql<{ products: number; subs: number }[]>`
      select (select count(*)::int from products where ${isSub ? sql`subcategory_id = ${id}` : sql`category_id = ${id}`}) as products,
             (select count(*)::int from categories where parent_category_id = ${id}) as subs`,
    isSub
      ? sql<{ id: number; name: string }[]>`select id, name from categories where parent_category_id = ${category.parent_category_id} and id <> ${id} order by sort_order, name`
      : sql<{ id: number; name: string }[]>`select id, name from categories where parent_category_id is null and id <> ${id} order by sort_order, name`,
  ]);

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={category.name}
        subtitle={`${products} product${products === 1 ? "" : "s"}${isSub ? " · sub-category" : ""}`}
        actions={
          <>
            <Link href="/admin/categories" className="btn btn-ghost">← Categories</Link>
            <Link href={`/admin/products?category=${id}`} className="btn btn-ghost">View products</Link>
          </>
        }
      />
      {(created || saved) && <p role="status" className="mb-4 rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">{created ? "Category created." : "Category saved."}</p>}
      <CategoryForm category={category} parents={parents} key={JSON.stringify(category)} />
      <section className="card mt-6 border-[#f3c2b9] p-5">
        <h2 className="mb-3 font-semibold text-ember-deep">Delete category</h2>
        <CategoryDelete id={id} name={category.name} productCount={products} subCount={subs} isSub={isSub} targets={targets} />
      </section>
    </div>
  );
}
