import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchForm } from "@/components/shop/header";
import { Listing } from "@/components/shop/listing";
import { ProductGridSkeleton } from "@/components/shop/product-card";
import { sp } from "@/components/ui/misc";

export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const q = sp((await searchParams).q, 80);
  return q
    ? { title: `Search: ${q}`, robots: { index: false, follow: true } }
    : { title: "Shop all sports equipment & sportswear", description: "Browse cricket, football, basketball, badminton, fitness gear, sportswear and more from Jaypee Sports.", alternates: { canonical: "/shop" } };
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="container-x py-8 md:py-10">
      <div className="mb-8 grid gap-4 md:flex md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Shop</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">All products</h1>
        </div>
        <SearchForm className="w-full md:hidden" />
      </div>
      <Suspense fallback={<ProductGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/shop">["searchParams"] }) {
  return <Listing basePath="/shop" searchParams={await searchParams} />;
}
