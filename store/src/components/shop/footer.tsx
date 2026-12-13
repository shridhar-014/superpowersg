import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import NewsletterForm from "@/components/shop/newsletter-form";
import { getNavCategories } from "@/lib/queries/catalog";
import { getSettings } from "@/lib/settings";

async function FooterContact() {
  const { store } = await getSettings();
  const social = [
    ["Facebook", store.facebook],
    ["Instagram", store.instagram],
    ["YouTube", store.youtube],
  ].filter(([, url]) => url);
  return (
    <div className="grid gap-2 text-sm text-white/70">
      {store.address && <p>{store.address}</p>}
      {store.phone && <p><a href={`tel:+91${store.phone}`} className="hover:text-white">+91 {store.phone}</a></p>}
      {store.email && <p><a href={`mailto:${store.email}`} className="hover:text-white">{store.email}</a></p>}
      {store.whatsapp && (
        <p><a href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">WhatsApp us</a></p>
      )}
      {social.length > 0 && (
        <p className="mt-2 flex gap-4">
          {social.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-white hover:text-ember">{name}</a>)}
        </p>
      )}
      {store.gstin && <p className="mt-2 text-xs">GSTIN {store.gstin}</p>}
    </div>
  );
}

async function FooterCategories() {
  const cats = await getNavCategories();
  return (
    <ul className="grid gap-2 text-sm text-white/70">
      {cats.slice(0, 8).map((c) => <li key={c.id}><Link href={`/category/${c.slug}`} className="hover:text-white">{c.name}</Link></li>)}
    </ul>
  );
}

async function Year() {
  await connection();
  return new Date().getFullYear();
}

export default function Footer() {
  return (
    <footer className="mt-24 bg-ink text-white">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
        <div className="grid content-start gap-4">
          <Image src="/brand/jp-logo.svg" alt="Jaypee Sports" width={88} height={40} className="h-10 w-auto invert" />
          <p className="max-w-xs text-sm text-white/70">Sports equipment, sportswear and custom teamwear from Ranchi & Kolkata. Quality Par Excellence since 1997.</p>
          <Suspense fallback={null}><FooterContact /></Suspense>
        </div>
        <div>
          <h2 className="eyebrow mb-4 !text-white/50">Shop</h2>
          <Suspense fallback={null}><FooterCategories /></Suspense>
        </div>
        <div>
          <h2 className="eyebrow mb-4 !text-white/50">Help</h2>
          <ul className="grid gap-2 text-sm text-white/70">
            <li><Link href="/track" className="hover:text-white">Track your order</Link></li>
            <li><Link href="/account/orders" className="hover:text-white">My orders</Link></li>
            <li><Link href="/policies/shipping" className="hover:text-white">Shipping policy</Link></li>
            <li><Link href="/policies/returns" className="hover:text-white">Returns & refunds</Link></li>
            <li><Link href="/policies/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/policies/terms" className="hover:text-white">Terms of service</Link></li>
            <li><Link href="/policies/contact" className="hover:text-white">Contact us</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="eyebrow mb-4 !text-white/50">Stay in the game</h2>
          <p className="mb-4 text-sm text-white/70">New arrivals and offers, a couple of times a month. No spam.</p>
          <NewsletterForm dark />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-wrap justify-between gap-2 py-5 text-xs text-white/50">
          <p>© <Suspense fallback="1997–">{<Year />}</Suspense> Jaypee Sports. All rights reserved.</p>
          <p>Prices in INR, inclusive of applicable taxes unless stated.</p>
        </div>
      </div>
    </footer>
  );
}
