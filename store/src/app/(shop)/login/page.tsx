import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/shop/auth-forms";
import { Skeleton, sp } from "@/components/ui/misc";
import { getCustomer, safeNext } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="container-x grid max-w-md gap-6 py-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
        <p className="mt-1 text-muted">Track orders, save addresses and keep a wishlist.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-72 !rounded-3xl" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const next = safeNext(sp((await searchParams).next, 300));
  if (await getCustomer()) redirect(next);
  return <LoginForm next={next} />;
}
