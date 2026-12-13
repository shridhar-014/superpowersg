import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import NewsletterForm from "@/components/shop/newsletter-form";
import { ProductGrid, ProductGridSkeleton } from "@/components/shop/product-card";
import { Skeleton } from "@/components/ui/misc";
import { getBanners, getHomeShelves, getNavCategories, getTestimonials, listBrands, type ProductCardData } from "@/lib/queries/catalog";

const CLIENTS: [string, string][] = [
  ["govt-of-jharkhand", "Government of Jharkhand"],
  ["indian-army", "Indian Army"],
  ["sail", "SAIL — Steel Authority of India"],
  ["indian-olympics", "Indian Olympic Association"],
  ["sai", "SAI — Sports Authority of India"],
  ["jindal-steel", "Jindal Steel & Power"],
  ["indian-athletics", "Indian Athletics"],
  ["south-asian-federation", "South Asian Athletics Federation"],
  ["sajha", "SAJHA — Sports Authority of Jharkhand"],
  ["joa", "Jharkhand Olympic Association"],
  ["khelo-jharkhand", "Khelo Jharkhand — Directorate of Sports and Youth Affairs"],
  ["jharkhand-wrestling", "Jharkhand State Wrestling Association"],
  ["mecon", "MECON Limited"],
  ["cmpdi", "CMPDI — Central Mine Planning & Design Institute"],
  ["kiit", "KIIT"],
];

const ORG_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SportingGoodsStore",
  name: "Jaypee Sports",
  slogan: "Quality Par Excellence",
  foundingDate: "1997",
  telephone: "+91-9155142770",
  email: "Jaypeesports@gmail.com",
  sameAs: ["https://www.facebook.com/JaypeeSportsSalesPvtLtd"],
  address: { "@type": "PostalAddress", streetAddress: "Bharti Compound, South Kusai, Doranda", addressLocality: "Ranchi", addressRegion: "Jharkhand", postalCode: "834002", addressCountry: "IN" },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD).replace(/</g, "\\u003c") }} />
      <Suspense fallback={<HeroSkeleton />}>
        <Hero />
      </Suspense>
      <Suspense fallback={<SectionSkeleton title="Shop by sport" />}>
        <FeaturedCategories />
      </Suspense>
      <Suspense fallback={<SectionSkeleton title="Best sellers" grid />}>
        <Shelves />
      </Suspense>
      <TrustedBy />
      <Suspense fallback={null}>
        <Testimonials />
      </Suspense>
      <section className="container-x mt-20">
        <div className="grid gap-6 rounded-3xl bg-canvas p-8 md:grid-cols-2 md:items-center md:p-12">
          <div>
            <p className="eyebrow">Newsletter</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">New arrivals and team offers, first.</h2>
            <p className="mt-2 text-muted">Join for occasional updates on fresh stock, discounts and season kits.</p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

function HeroSkeleton() {
  return (
    <div className="container-x mt-6">
      <Skeleton className="h-[420px] !rounded-3xl md:h-[480px]" />
    </div>
  );
}

function SectionSkeleton({ title, grid = false }: { title: string; grid?: boolean }) {
  return (
    <section className="container-x mt-16">
      <h2 className="mb-6 text-2xl font-bold tracking-tight">{title}</h2>
      {grid ? <ProductGridSkeleton count={4} /> : <Skeleton className="h-40 !rounded-3xl" />}
    </section>
  );
}

async function Hero() {
  const banners = await getBanners();
  const main = banners[0];
  const side = banners.slice(1, 3);
  if (!main) {
    return (
      <section className="container-x mt-6">
        <div className="rounded-3xl bg-ink px-8 py-20 text-white md:px-14">
          <p className="eyebrow !text-white/60">Since 1997</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold tracking-tight md:text-6xl">Gear up. Play harder.</h1>
          <Link href="/shop" className="btn btn-ember mt-8">Shop all products</Link>
        </div>
      </section>
    );
  }
  return (
    <section className="container-x mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="relative isolate flex min-h-[420px] items-end overflow-hidden rounded-3xl bg-ink p-8 text-white md:min-h-[480px] md:p-12">
        {main.image_url && <Image src={main.image_url} alt="" fill priority sizes="(max-width: 1024px) 100vw, 66vw" className="-z-10 object-cover opacity-70" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <div className="max-w-xl">
          <p className="eyebrow inline-block rounded-full bg-ember px-3 py-1 !text-white">Jaypee Sports · Since 1997</p>
          <h1 className="mt-3 text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">{main.title}</h1>
          {main.subtitle && <p className="mt-4 text-lg text-white/80">{main.subtitle}</p>}
          <Link href={main.cta_href || "/shop"} className="btn btn-ember mt-8">{main.cta_label || "Shop now"}</Link>
        </div>
      </div>
      {side.length > 0 && (
        <div className="grid gap-4">
          {side.map((b) => (
            <Link key={b.id} href={b.cta_href || "/shop"} className="group relative isolate flex min-h-[200px] items-end overflow-hidden rounded-3xl bg-ink-2 p-6 text-white">
              {b.image_url && <Image src={b.image_url} alt="" fill sizes="(max-width: 1024px) 100vw, 33vw" className="-z-10 object-cover opacity-60 transition-transform duration-500 group-hover:scale-105" />}
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/90 to-transparent" />
              <div>
                <h2 className="text-xl font-bold">{b.title}</h2>
                {b.subtitle && <p className="mt-1 text-sm text-white/80">{b.subtitle}</p>}
                <span className="mt-3 inline-block text-sm font-semibold text-ember">{b.cta_label || "Shop now"} →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

async function FeaturedCategories() {
  const cats = await getNavCategories();
  if (cats.length === 0) return null;
  return (
    <section className="container-x mt-16" aria-labelledby="cats-h">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 id="cats-h" className="text-2xl font-bold tracking-tight md:text-3xl">Shop by sport</h2>
        <Link href="/shop" className="text-sm font-semibold hover:underline">View all →</Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cats.map((c) => (
          <li key={c.id}>
            <Link href={`/category/${c.slug}`} className="group relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl border border-line bg-white p-4 transition-colors hover:border-ink hover:bg-ink hover:text-white">
              {c.image_url && <Image src={c.image_url} alt="" fill sizes="(max-width: 640px) 50vw, 16vw" className="-z-10 object-cover opacity-25 transition-opacity group-hover:opacity-40" />}
              <span className="font-bold leading-tight">{c.name}</span>
              <span className="text-xs text-muted group-hover:text-white/70">{c.count > 0 ? `${c.count} product${c.count === 1 ? "" : "s"}` : "Coming soon"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Shelf({ id, title, href, products }: { id: string; title: string; href: string; products: ProductCardData[] }) {
  if (products.length === 0) return null;
  return (
    <section className="container-x mt-16" aria-labelledby={id}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 id={id} className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
        <Link href={href} className="text-sm font-semibold hover:underline">See all →</Link>
      </div>
      <ProductGrid products={products.slice(0, 8)} />
    </section>
  );
}

async function Shelves() {
  const [{ featured, bestsellers, newest, offers }, brands] = await Promise.all([getHomeShelves(), listBrands()]);
  return (
    <>
      <Shelf id="best-h" title="Best sellers" href="/shop?sort=popular" products={bestsellers.length ? bestsellers : featured} />
      {offers.length > 0 && (
        <section className="mt-16 bg-ink py-14 text-white" aria-labelledby="offers-h">
          <div className="container-x">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow !text-ember">Special offers</p>
                <h2 id="offers-h" className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Deals on the field</h2>
              </div>
              <Link href="/shop?sale=1" className="text-sm font-semibold hover:underline">All offers →</Link>
            </div>
            <div className="[&_.text-muted]:text-white/60">
              <ProductGrid products={offers.slice(0, 4)} />
            </div>
          </div>
        </section>
      )}
      <Shelf id="new-h" title="New arrivals" href="/shop?sort=newest" products={newest} />
      {featured.length > 0 && bestsellers.length > 0 && <Shelf id="feat-h" title="Featured" href="/shop" products={featured} />}
      {brands.length > 1 && (
        <section className="container-x mt-16" aria-labelledby="brands-h">
          <h2 id="brands-h" className="mb-6 text-2xl font-bold tracking-tight md:text-3xl">Featured brands</h2>
          <ul className="flex flex-wrap gap-3">
            {brands.slice(0, 16).map((b) => (
              <li key={b.brand}>
                <Link href={`/shop?brand=${encodeURIComponent(b.brand)}`} className="block rounded-full border border-line px-5 py-2.5 font-semibold transition-colors hover:border-ink hover:bg-ink hover:text-white">
                  {b.brand}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function TrustedBy() {
  return (
    <section className="container-x mt-20" aria-labelledby="trust-h">
      <h2 id="trust-h" className="eyebrow text-center">Trusted by teams, institutions and federations</h2>
      <ul className="mt-6 grid grid-cols-3 items-center gap-6 sm:grid-cols-5">
        {CLIENTS.map(([file, name]) => (
          <li key={file} className="flex justify-center">
            <Image src={`/brand/clients/${file}.png`} alt={name} width={120} height={60} className="h-12 w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0" />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Testimonials() {
  const items = await getTestimonials();
  if (items.length === 0) return null;
  return (
    <section className="container-x mt-20" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="mb-6 text-2xl font-bold tracking-tight md:text-3xl">What our customers say</h2>
      <ul className="grid gap-4 md:grid-cols-3">
        {items.map((t) => (
          <li key={t.id} className="card grid gap-3 p-6">
            <p className="text-ember" aria-label={`${t.rating} out of 5 stars`}>{"★".repeat(t.rating)}<span className="text-line">{"★".repeat(5 - t.rating)}</span></p>
            <blockquote className="text-pretty">“{t.quote}”</blockquote>
            <p className="text-sm font-semibold">{t.name}{t.location && <span className="font-normal text-muted"> · {t.location}</span>}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
