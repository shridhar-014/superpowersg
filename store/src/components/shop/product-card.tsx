import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { Price } from "@/components/shop/price";
import { discountPercent, toPaise } from "@/lib/money";
import type { ProductCardData } from "@/lib/queries/catalog";

export function ProductCard({ p, priority = false }: { p: ProductCardData; priority?: boolean }) {
  const off = p.discounted_price ? discountPercent(toPaise(p.price), toPaise(p.discounted_price)) : 0;
  const out = p.stock_quantity <= 0;
  return (
    <article className="group relative flex flex-col">
      <Link href={`/product/${p.slug}`} className="block overflow-hidden rounded-2xl outline-offset-4">
        <ProductImage
          src={p.image}
          alt={p.name}
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className={`aspect-square rounded-2xl transition-transform duration-500 ease-out group-hover:scale-[1.03] ${out ? "opacity-60" : ""}`}
        />
        <span className="sr-only">{p.name}</span>
      </Link>
      <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
        {off > 0 && <span className="badge bg-ember text-white">−{off}%</span>}
        {out && <span className="badge badge-ink">Out of stock</span>}
      </div>
      <div className="mt-3 grid gap-1 px-0.5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">{p.brand ?? p.category}</p>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          <Link href={`/product/${p.slug}`} className="hover:underline">{p.name}</Link>
        </h3>
        <Price price={p.price} sale={p.discounted_price} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: ProductCardData[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard p={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="grid gap-3">
          <div className="skeleton aspect-square !rounded-2xl" />
          <div className="skeleton h-3 w-1/3" />
          <div className="skeleton h-4 w-4/5" />
          <div className="skeleton h-4 w-1/4" />
        </li>
      ))}
    </ul>
  );
}
