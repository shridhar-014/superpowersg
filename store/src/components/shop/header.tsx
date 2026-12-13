import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import MobileMenu from "@/components/shop/mobile-menu";
import { cartCount } from "@/lib/cart";
import { getNavCategories } from "@/lib/queries/catalog";
import { getSettings } from "@/lib/settings";

async function Announcement() {
  const s = await getSettings();
  if (!s.announcement.enabled || !s.announcement.text) return null;
  return <div className="bg-ink px-4 py-2 text-center text-xs font-medium text-white sm:text-sm">{s.announcement.text}</div>;
}

const NAV_MAX = 8;

function Dropdown({ children, align = "left" }: { children: React.ReactNode; align?: "left" | "right" }) {
  return (
    <div className={`invisible absolute top-full z-40 min-w-56 translate-y-1 rounded-2xl border border-line bg-white p-2 opacity-0 shadow-xl transition-all duration-150 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 ${align === "right" ? "right-0" : "left-0"}`}>
      <ul>{children}</ul>
    </div>
  );
}

async function CategoryNav() {
  const cats = await getNavCategories();
  return (
    <>
      <div className="absolute left-4 top-1/2 -translate-y-1/2 md:left-6 lg:hidden">
        <MobileMenu categories={cats} />
      </div>
      <nav aria-label="Categories" className="hidden border-t border-line lg:block">
        <ul className="container-x flex items-center gap-1 text-sm font-medium">
          <li><Link href="/shop" className="block px-3 py-3 hover:text-ember-deep">All</Link></li>
          {cats.slice(0, NAV_MAX).map((c) => (
            <li key={c.id} className="group relative">
              <Link href={`/category/${c.slug}`} className="block whitespace-nowrap px-3 py-3 hover:text-ember-deep">{c.name}</Link>
              {c.subs.length > 0 && (
                <Dropdown>
                  {c.subs.map((s) => (
                    <li key={s.id}><Link href={`/category/${s.slug}`} className="block rounded-lg px-3 py-2 hover:bg-canvas">{s.name}</Link></li>
                  ))}
                </Dropdown>
              )}
            </li>
          ))}
          {cats.length > NAV_MAX && (
            <li className="group relative">
              <button type="button" className="flex items-center gap-1 whitespace-nowrap px-3 py-3 hover:text-ember-deep" aria-haspopup="true">
                More <span aria-hidden="true">▾</span>
              </button>
              <Dropdown align="right">
                {cats.slice(NAV_MAX).map((c) => (
                  <li key={c.id}><Link href={`/category/${c.slug}`} className="block rounded-lg px-3 py-2 hover:bg-canvas">{c.name}</Link></li>
                ))}
              </Dropdown>
            </li>
          )}
        </ul>
      </nav>
    </>
  );
}

function CartIcon({ count }: { count: number }) {
  return (
    <Link href="/cart" className="relative grid size-11 place-items-center rounded-full hover:bg-canvas" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M5 7h14l-1.2 12.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 7z" strokeLinejoin="round" />
        <path d="M9 10V6a3 3 0 0 1 6 0v4" strokeLinecap="round" />
      </svg>
      {count > 0 && (
        <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-ember px-1 text-[11px] font-bold leading-5 text-white" data-testid="cart-count">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

async function CartLink() {
  return <CartIcon count={await cartCount()} />;
}

export function SearchForm({ className = "", autoFocus = false }: { className?: string; autoFocus?: boolean }) {
  return (
    <form action="/shop" role="search" className={`relative ${className}`}>
      <label htmlFor={autoFocus ? "q-page" : "q-header"} className="sr-only">Search products</label>
      <input
        id={autoFocus ? "q-page" : "q-header"}
        name="q"
        type="search"
        placeholder="Search footballs, bats, jerseys…"
        className="input !rounded-full !bg-canvas !pl-11"
        maxLength={80}
        autoFocus={autoFocus}
      />
      <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" strokeLinecap="round" />
      </svg>
    </form>
  );
}

export default function Header() {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <Suspense fallback={null}>
        <Announcement />
      </Suspense>
      <div className="relative">
        <div className="container-x flex h-16 items-center gap-4 md:h-[72px]">
          <Link href="/" className="mx-auto flex shrink-0 items-center gap-2 lg:mx-0" aria-label="Jaypee Sports home">
            <Image src="/brand/jp-logo.svg" alt="" width={66} height={30} priority className="h-[30px] w-auto" />
            <Image src="/brand/wordmark.svg" alt="Jaypee Sports" width={120} height={26} priority className="hidden h-[22px] w-auto sm:block" />
          </Link>
          <SearchForm className="mx-auto hidden w-full max-w-xl md:block" />
          <div className="absolute right-4 flex items-center md:static md:right-auto">
            <Link href="/shop" className="grid size-11 place-items-center rounded-full hover:bg-canvas md:hidden" aria-label="Search">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" strokeLinecap="round" /></svg>
            </Link>
            <Link href="/account" className="grid size-11 place-items-center rounded-full hover:bg-canvas" aria-label="My account">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" strokeLinecap="round" /></svg>
            </Link>
            <Suspense fallback={<CartIcon count={0} />}>
              <CartLink />
            </Suspense>
          </div>
        </div>
        <Suspense fallback={<div className="hidden h-[45px] border-t border-line lg:block" />}>
          <CategoryNav />
        </Suspense>
      </div>
      <div className="h-px bg-line" />
    </header>
  );
}
