import type { Metadata } from "next";
import { Suspense } from "react";
import { PasswordForm, ProfileForm } from "@/components/shop/account-forms";
import { Skeleton } from "@/components/ui/misc";
import { requireCustomer } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default function AccountPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 !rounded-3xl" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireCustomer("/account");
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Hi, {user.name.split(" ")[0]}</h1>
        <p className="mt-1 text-muted">Manage your details and password.</p>
      </div>
      <section className="card p-6" aria-labelledby="profile-h">
        <h2 id="profile-h" className="mb-4 text-lg font-bold">Profile</h2>
        <ProfileForm name={user.name} email={user.email} phone={user.phone ?? ""} />
      </section>
      <section className="card p-6" aria-labelledby="pw-h">
        <h2 id="pw-h" className="mb-4 text-lg font-bold">Password</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
