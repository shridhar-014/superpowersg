import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Listing } from "@/components/shop/listing";
import { ProductGridSkeleton } from "@/components/shop/product-card";
import { Skeleton } from "@/components/ui/misc";
import { getCategoryBySlug, getNavCategories } from "@/lib/queries/catalog";

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound(); // real 404 status for crawlers
  return {
    title: cat.parent_name ? `${cat.name} – ${cat.parent_name}` : `${cat.name} equipment & gear`,
    description: cat.description ?? `Shop ${cat.name.toLowerCase()} at Jaypee Sports — genuine brands, fast delivery across India.`,
    alternates: { canonical: `/category/${cat.slug}` },
    openGraph: cat.image_url ? { images: [cat.image_url] } : undefined,
  };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  return (
    <div className="container-x py-8 md:py-10">
      <Suspense
        fallback={
          <>
            <Skeleton className="mb-8 h-16 w-72" />
            <ProductGridSkeleton />
          </>
        }
      >
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: Pick<PageProps<"/category/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound();
  const nav = await getNavCategories();
  const top = nav.find((c) => c.id === (cat.parent_category_id ?? cat.id));
  const subs = (top?.subs ?? []).map((s) => ({ name: s.name, slug: s.slug, active: s.slug === cat.slug }));
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <ol className="flex flex-wrap gap-1.5">
          <li><Link href="/" className="hover:underline">Home</Link> /</li>
          <li><Link href="/shop" className="hover:underline">Shop</Link> /</li>
          {cat.parent_slug && <li><Link href={`/category/${cat.parent_slug}`} className="hover:underline">{cat.parent_name}</Link> /</li>}
          <li aria-current="page" className="text-ink">{cat.name}</li>
        </ol>
      </nav>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{cat.name}</h1>
        {cat.description && <p className="mt-2 max-w-2xl text-muted">{cat.description}</p>}
        {subs.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2 lg:hidden">
            {subs.map((s) => (
              <li key={s.slug}>
                <Link href={`/category/${s.slug}`} aria-current={s.active ? "page" : undefined}
                  className={`block rounded-full border px-4 py-1.5 text-sm font-medium ${s.active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Listing
        basePath={`/category/${cat.slug}`}
        searchParams={await searchParams}
        categoryId={cat.parent_category_id ?? cat.id}
        subcategoryId={cat.parent_category_id ? cat.id : undefined}
        subcategories={subs}
      />
    </>
  );
}
