import type { Metadata } from "next";
import Link from "next/link";
import { TrackForm } from "@/components/shop/auth-forms";

export const metadata: Metadata = { title: "Track your order", description: "Check the status of your Jaypee Sports order." };

export default function TrackPage() {
  return (
    <div className="container-x grid max-w-md gap-6 py-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Track your order</h1>
        <p className="mt-1 text-muted">Enter your order number and the phone number or email you used at checkout.</p>
      </div>
      <TrackForm />
      <p className="text-sm text-muted">Have an account? <Link href="/account/orders" className="font-semibold text-ink underline">See all your orders</Link></p>
    </div>
  );
}
