import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ProductForm, { type CategoryOption } from "@/components/admin/product-form";
import { PageHeader, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="Add product" actions={<Link href="/admin/products" className="btn btn-ghost">← All products</Link>} />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  await requireAdmin();
  const categories = await sql<CategoryOption[]>`select id, name, parent_category_id from categories order by sort_order, name`;
  if (categories.length === 0)
    return (
      <p className="card p-6">
        Create a category first. <Link className="underline" href="/admin/categories">Go to categories →</Link>
      </p>
    );
  return <ProductForm categories={categories} />;
}
