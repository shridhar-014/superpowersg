"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavCategory } from "@/lib/queries/catalog";

export default function MobileMenu({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname();
  // Remember which page the menu was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <>
      <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-canvas lg:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <nav className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="eyebrow">Shop by sport</span>
              <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-canvas" aria-label="Close menu" onClick={() => setOpen(false)}>✕</button>
            </div>
            <ul className="grid gap-1">
              <li><Link href="/shop" className="block rounded-xl px-3 py-3 font-semibold hover:bg-canvas">All products</Link></li>
              {categories.map((c) => (
                <li key={c.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl px-3 py-3 font-semibold hover:bg-canvas">
                      {c.name}
                      {c.subs.length > 0 && <span className="text-muted transition-transform group-open:rotate-45">+</span>}
                    </summary>
                    <ul className="mb-2 ml-3 grid gap-1 border-l border-line pl-3">
                      <li><Link href={`/category/${c.slug}`} className="block py-2 text-sm">All {c.name}</Link></li>
                      {c.subs.map((s) => (
                        <li key={s.id}><Link href={`/category/${s.slug}`} className="block py-2 text-sm text-muted">{s.name}</Link></li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
            <div className="mt-auto grid gap-2 border-t border-line pt-4 text-sm">
              <Link href="/account" className="py-2">My account</Link>
              <Link href="/track" className="py-2">Track an order</Link>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
