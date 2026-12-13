import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CategoryForm from "@/components/admin/category-form";
import { PageHeader, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Add category" };

export default function NewCategoryPage({ searchParams }: PageProps<"/admin/categories/new">) {
  return (
    <div className="max-w-2xl">
      <PageHeader title="Add category" actions={<Link href="/admin/categories" className="btn btn-ghost">← Categories</Link>} />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <NewCategory searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewCategory({ searchParams }: { searchParams: PageProps<"/admin/categories/new">["searchParams"] }) {
  await requireAdmin();
  const parent = Number((await searchParams).parent) || null;
  const parents = await sql<{ id: number; name: string }[]>`select id, name from categories where parent_category_id is null order by sort_order, name`;
  return <CategoryForm parents={parents} defaultParent={parent} />;
}
