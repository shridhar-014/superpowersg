import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteAddress, setDefaultAddress } from "@/app/(shop)/_actions/account";
import { AddressForm } from "@/components/shop/account-forms";
import { SubmitButton } from "@/components/ui/form";
import { sp, TableSkeleton } from "@/components/ui/misc";
import { requireCustomer } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "My addresses", robots: { index: false } };

export default function AddressesPage({ searchParams }: PageProps<"/account/addresses">) {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Addresses</h1>
      <Suspense fallback={<TableSkeleton rows={3} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/account/addresses">, "searchParams">) {
  const user = await requireCustomer("/account/addresses");
  const s = await searchParams;
  const editId = Number(sp(s.edit));
  const addresses = await sql<{ id: number; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string; is_default: boolean }[]>`
    select a.id, a.label, a.full_name, a.phone, a.address_line, a.city, a.state, a.postal_code, a.is_default
      from addresses a join customers c on c.id = a.customer_id
     where c.user_id = ${user.userId} order by a.is_default desc, a.created_at`;
  const editing = addresses.find((a) => a.id === editId);
  return (
    <div className="grid gap-8">
      {sp(s.saved) && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Address saved.</p>}
      {addresses.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="card grid gap-3 p-5 text-sm">
              <div className="flex items-center gap-2">
                <b>{a.label || a.full_name}</b>
                {a.is_default && <span className="badge badge-ink">Default</span>}
              </div>
              <p>{a.full_name} · {a.phone}<br />{a.address_line}<br />{a.city}, {a.state} {a.postal_code}</p>
              <div className="flex flex-wrap gap-3">
                <Link href={`/account/addresses?edit=${a.id}`} className="font-semibold underline">Edit</Link>
                {!a.is_default && (
                  <form action={setDefaultAddress}>
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton className="font-semibold underline">Make default</SubmitButton>
                  </form>
                )}
                <form action={deleteAddress}>
                  <input type="hidden" name="id" value={a.id} />
                  <SubmitButton className="font-semibold text-ember-deep underline" confirm="Delete this address?">Delete</SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className="card p-6" aria-labelledby="addr-h">
        <h2 id="addr-h" className="mb-4 text-lg font-bold">{editing ? "Edit address" : "Add a new address"}</h2>
        <AddressForm key={editing?.id ?? "new"} address={editing} />
        {editing && <Link href="/account/addresses" className="mt-3 inline-block text-sm underline">Cancel editing</Link>}
      </section>
    </div>
  );
}
