import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { toggleWishlist } from "@/app/(shop)/_actions/account";
import { ProductCard, ProductGridSkeleton } from "@/components/shop/product-card";
import { SubmitButton } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { requireCustomer } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { getProductsByIds } from "@/lib/queries/catalog";

export const metadata: Metadata = { title: "My wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Wishlist</h1>
      <Suspense fallback={<ProductGridSkeleton count={3} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const user = await requireCustomer("/account/wishlist");
  const rows = await sql<{ product_id: number }[]>`select product_id from wishlists where user_id = ${user.userId} order by created_at desc`;
  const products = await getProductsByIds(rows.map((r) => r.product_id));
  const ordered = rows.map((r) => products.find((p) => p.id === r.product_id)).filter((p) => p !== undefined);
  if (ordered.length === 0) {
    return (
      <EmptyState title="Your wishlist is empty">
        <p>Tap “Add to wishlist” on any product to save it for later.</p>
        <Link href="/shop" className="btn btn-primary mt-4">Browse products</Link>
      </EmptyState>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
      {ordered.map((p) => (
        <li key={p.id} className="grid content-start gap-2">
          <ProductCard p={p} />
          <form action={toggleWishlist}>
            <input type="hidden" name="product_id" value={p.id} />
            <input type="hidden" name="back" value="/account/wishlist" />
            <SubmitButton className="text-sm font-medium text-muted underline hover:text-ember-deep">Remove</SubmitButton>
          </form>
        </li>
      ))}
    </ul>
  );
}
