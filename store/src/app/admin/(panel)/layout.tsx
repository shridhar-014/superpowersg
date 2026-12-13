import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import AdminNav from "@/components/admin/admin-nav";
import { Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Jaypee Sports" },
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [{ low, pending }] = await sql<{ low: number; pending: number }[]>`
    select (select count(*)::int from products where status = 'active' and stock_quantity <= low_stock_threshold) as low,
           (select count(*)::int from orders where order_status = 'pending') as pending`;
  return (
    <div className="min-h-dvh bg-canvas md:flex">
      <AdminNav adminName={admin.name} lowStock={low} pendingOrders={pending} />
      <main id="main" className="min-w-0 flex-1 px-4 pb-16 pt-6 md:px-8 md:pt-8">
        {children}
      </main>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="min-h-dvh bg-canvas md:flex" aria-busy="true">
      <div className="hidden w-64 shrink-0 bg-ink md:block" />
      <div className="flex-1 space-y-4 p-8">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}
