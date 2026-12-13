"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { adminLogout } from "@/app/admin/_actions/auth";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/admin/orders", label: "Orders", icon: "M6 2h12l1 6H5l1-6zM5 8h14v13H5z", badge: "pending" as const },
  { href: "/admin/products", label: "Products", icon: "M20 7l-8-4-8 4 8 4 8-4zM4 7v10l8 4 8-4V7" },
  { href: "/admin/categories", label: "Categories", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/admin/inventory", label: "Inventory", icon: "M3 7h18M3 12h18M3 17h18", badge: "low" as const },
  { href: "/admin/customers", label: "Customers", icon: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0" },
  { href: "/admin/coupons", label: "Coupons", icon: "M3 9a3 3 0 0 0 0 6v4h18v-4a3 3 0 0 0 0-6V5H3z" },
  { href: "/admin/content", label: "Banners & reviews", icon: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" },
  { href: "/admin/settings", label: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 8 7 7 5 11l2 1v0l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4z" },
  { href: "/admin/audit", label: "Audit log", icon: "M9 12h6M9 16h6M7 3h10l3 3v15H4V3z" },
];

export default function AdminNav({ adminName, lowStock, pendingOrders }: { adminName: string; lowStock: number; pendingOrders: number }) {
  const pathname = usePathname();
  // Remember which page the menu was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  const badges = { low: lowStock, pending: pendingOrders };

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 text-white md:hidden">
        <Link href="/admin" className="flex items-center gap-2 font-semibold">
          <Image src="/brand/jp-logo.svg" alt="" width={62} height={28} className="h-7 w-auto invert" />
          Admin
        </Link>
        <button
          type="button"
          className="btn btn-sm border-white/20 bg-white/10 text-white"
          aria-expanded={open}
          aria-controls="admin-sidebar"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>

      <aside
        id="admin-sidebar"
        className={`${open ? "block" : "hidden"} fixed inset-x-0 top-[60px] bottom-0 z-20 overflow-y-auto bg-ink text-white md:sticky md:top-0 md:block md:h-dvh md:w-64 md:shrink-0`}
      >
        <div className="hidden items-center gap-3 px-6 pb-6 pt-7 md:flex">
          <Image src="/brand/jp-logo.svg" alt="" width={75} height={34} className="h-[34px] w-auto invert" />
          <div>
            <p className="text-sm font-bold leading-tight">Jaypee Sports</p>
            <p className="text-xs text-white/50">Store admin</p>
          </div>
        </div>
        <nav aria-label="Admin" className="px-3 py-3 md:py-0">
          <ul className="grid gap-1">
            {NAV.map((item) => {
              const count = item.badge ? badges[item.badge] : 0;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                      active ? "bg-white text-ink" : "text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                      <path d={item.icon} />
                    </svg>
                    <span className="flex-1">{item.label}</span>
                    {count > 0 && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${item.badge === "low" ? "bg-ember text-white" : "bg-white/15"} ${active ? "!bg-ink !text-white" : ""}`}>
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-6 border-t border-white/10 px-6 py-5 text-sm">
          <p className="truncate text-white/60">Signed in as</p>
          <p className="truncate font-semibold">{adminName}</p>
          <div className="mt-4 flex gap-2">
            <Link href="/" className="btn btn-sm border-white/20 bg-white/10 text-white" target="_blank">
              View store
            </Link>
            <form action={adminLogout}>
              <button type="submit" className="btn btn-sm border-white/20 bg-transparent text-white/80 hover:text-white">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
