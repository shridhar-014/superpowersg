import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-x grid max-w-xl justify-items-center gap-4 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">We couldn&apos;t find that page</h1>
      <p className="text-muted">It may have moved, sold out or never existed. Try searching or browse the shop.</p>
      <div className="flex gap-3">
        <Link href="/shop" className="btn btn-primary">Browse products</Link>
        <Link href="/" className="btn btn-ghost">Home</Link>
      </div>
    </div>
  );
}
