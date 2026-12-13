import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RegisterForm } from "@/components/shop/auth-forms";
import { Skeleton, sp } from "@/components/ui/misc";
import { getCustomer, safeNext } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <div className="container-x grid max-w-md gap-6 py-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Create an account</h1>
        <p className="mt-1 text-muted">Faster checkout, order history and a wishlist.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 !rounded-3xl" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/register">, "searchParams">) {
  const next = safeNext(sp((await searchParams).next, 300));
  if (await getCustomer()) redirect(next);
  return <RegisterForm next={next} />;
}
