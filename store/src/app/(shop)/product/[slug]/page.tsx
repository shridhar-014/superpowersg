import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toggleWishlist } from "@/app/(shop)/_actions/account";
import AddToCart from "@/components/shop/add-to-cart";
import Gallery from "@/components/shop/gallery";
import { Price } from "@/components/shop/price";
import { ProductGrid } from "@/components/shop/product-card";
import { Skeleton } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/form";
import { getCustomer } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { toPaise, toRupeeString } from "@/lib/money";
import { getProductBySlug, getRelated } from "@/lib/queries/catalog";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound(); // real 404 status for crawlers
  const description = p.meta_description || p.short_description || `${p.name}${p.brand ? ` by ${p.brand}` : ""} — buy online at Jaypee Sports.`;
  return {
    title: p.meta_title || p.name,
    description: description.slice(0, 300),
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: description.slice(0, 300), images: p.images[0] ? [p.images[0].image_url] : undefined },
  };
}

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <div className="container-x py-6 md:py-10">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-2" aria-busy="true">
      <Skeleton className="aspect-square !rounded-3xl" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-4/5" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

async function ProductContent({ params }: { params: PageProps<"/product/[slug]">["params"] }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const [related, settings, user] = await Promise.all([getRelated(p), getSettings(), getCustomer()]);
  const wished = user ? (await sql`select 1 from wishlists where user_id = ${user.userId} and product_id = ${p.id}`).length > 0 : false;

  const mrp = toPaise(p.price);
  const base = p.discounted_price ? toPaise(p.discounted_price) : mrp;
  const variants = p.variants.map((v) => ({ id: v.id, size: v.size, colour: v.colour, price: v.price ? toPaise(v.price) : null, stock: v.stock_quantity }));
  const inStock = variants.length ? variants.some((v) => v.stock > 0) : p.stock_quantity > 0;
  const freeAbove = settings.shipping.free_above;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    description: p.short_description || p.description || undefined,
    image: p.images.map((i) => (i.image_url.startsWith("http") ? i.image_url : `${siteUrl()}${i.image_url}`)),
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    category: p.subcategory_name ?? p.category_name,
    offers: {
      "@type": "Offer",
      url: `${siteUrl()}/product/${p.slug}`,
      priceCurrency: "INR",
      price: toRupeeString(base),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Jaypee Sports" },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
        <ol className="flex flex-wrap gap-1.5">
          <li><Link href="/" className="hover:underline">Home</Link> /</li>
          <li><Link href={`/category/${p.category_slug}`} className="hover:underline">{p.category_name}</Link> /</li>
          {p.subcategory_slug && <li><Link href={`/category/${p.subcategory_slug}`} className="hover:underline">{p.subcategory_name}</Link> /</li>}
          <li aria-current="page" className="line-clamp-1 text-ink">{p.name}</li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery images={p.images} name={p.name} />

        <div className="grid content-start gap-6">
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {p.brand && <p className="text-sm font-semibold uppercase tracking-wider text-muted">{p.brand}</p>}
              {p.is_bestseller && <span className="badge badge-ink">Best seller</span>}
            </div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">{p.name}</h1>
            <p className="text-xs text-muted">SKU: {p.sku}</p>
          </div>
          <div>
            <Price price={p.price} sale={p.discounted_price} size="lg" />
            <p className="mt-1 text-xs text-muted">{settings.tax.inclusive ? `Inclusive of ${settings.tax.label || "taxes"}` : `+ ${settings.tax.label || "tax"} at checkout`}</p>
          </div>
          {p.short_description && <p className="text-pretty text-ink-2">{p.short_description}</p>}

          <AddToCart productId={p.id} basePrice={base} mrp={mrp} stock={p.stock_quantity} variants={variants} />

          <form action={toggleWishlist}>
            <input type="hidden" name="product_id" value={p.id} />
            <input type="hidden" name="back" value={`/product/${p.slug}`} />
            <SubmitButton className="inline-flex items-center gap-2 text-sm font-semibold hover:underline">
              <svg width="18" height="18" viewBox="0 0 24 24" fill={wished ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" className={wished ? "text-ember" : ""} aria-hidden="true">
                <path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.2 3.4 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.6 0 5.9 3.7 4.5 7.2C19.5 16.4 12 21 12 21z" strokeLinejoin="round" />
              </svg>
              {wished ? "Saved to wishlist" : "Add to wishlist"}
            </SubmitButton>
          </form>

          <ul className="grid gap-2 rounded-2xl bg-canvas p-5 text-sm">
            <li className="flex gap-2"><Tick /><span>{freeAbove > 0 ? <>Free delivery on orders above <b>₹{freeAbove}</b></> : "Delivery across India"}</span></li>
            {settings.payments.cod_enabled && <li className="flex gap-2"><Tick />Cash on Delivery available</li>}
            <li className="flex gap-2"><Tick /><span>Bulk / team orders? <Link href="/policies/contact" className="font-semibold underline">Contact us</Link> for custom pricing</span></li>
          </ul>

          {p.description && (
            <section aria-labelledby="desc-h" className="border-t border-line pt-6">
              <h2 id="desc-h" className="mb-3 text-lg font-bold">Product details</h2>
              <div className="whitespace-pre-line text-pretty leading-relaxed text-ink-2">{p.description}</div>
            </section>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
            <dt className="text-muted">Category</dt>
            <dd><Link href={`/category/${p.category_slug}`} className="hover:underline">{p.category_name}</Link></dd>
            {p.subcategory_name && (<><dt className="text-muted">Type</dt><dd><Link href={`/category/${p.subcategory_slug}`} className="hover:underline">{p.subcategory_name}</Link></dd></>)}
            {p.brand && (<><dt className="text-muted">Brand</dt><dd>{p.brand}</dd></>)}
            <dt className="text-muted">SKU</dt>
            <dd>{p.sku}</dd>
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20" aria-labelledby="related-h">
          <h2 id="related-h" className="mb-6 text-2xl font-bold tracking-tight">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}

function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="mt-px shrink-0 text-ember" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
