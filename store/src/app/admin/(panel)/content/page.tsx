import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteBanner, deleteTestimonial } from "@/app/admin/_actions/content";
import { BannerForm, TestimonialForm, type BannerData, type TestimonialData } from "@/components/admin/content-forms";
import { ProductImage } from "@/components/product-image";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader, StatusBadge, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Banners & reviews" };

export default function ContentPage({ searchParams }: PageProps<"/admin/content">) {
  return (
    <>
      <PageHeader title="Banners & reviews" subtitle="Homepage promo banners and customer testimonials." />
      <Suspense fallback={<TableSkeleton rows={8} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/content">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const editBanner = Number(params.banner) || null;
  const editReview = Number(params.review) || null;
  const [banners, reviews] = await Promise.all([
    sql<BannerData[]>`select id, title, subtitle, image_url, cta_label, cta_href, status, sort_order from banners order by sort_order, id`,
    sql<TestimonialData[]>`select id, name, location, quote, rating, status, sort_order from testimonials order by sort_order, id`,
  ]);
  const banner = banners.find((b) => b.id === editBanner);
  const review = reviews.find((r) => r.id === editReview);

  return (
    <div className="grid gap-10">
      {params.saved && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">Saved.</p>}
      <section className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="grid content-start gap-3">
          <h2 className="text-lg font-semibold">Promo banners</h2>
          {banners.length === 0 && <p className="card p-5 text-sm text-muted">No banners — the homepage shows a default hero.</p>}
          {banners.map((b) => (
            <div key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
              <ProductImage src={b.image_url} alt="" sizes="160px" className="aspect-[16/9] w-40 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{b.title}</p>
                <p className="line-clamp-2 text-sm text-muted">{b.subtitle}</p>
                <p className="mt-1 text-xs text-muted">{b.cta_label && `${b.cta_label} → ${b.cta_href}`} · order {b.sort_order}</p>
              </div>
              <StatusBadge status={b.status} />
              <Link className="btn btn-ghost btn-sm" href={`/admin/content?banner=${b.id}`}>Edit</Link>
              <form action={deleteBanner}><input type="hidden" name="id" value={b.id} /><SubmitButton className="btn btn-danger btn-sm" confirm="Delete this banner?">Delete</SubmitButton></form>
            </div>
          ))}
        </div>
        <div className="card content-start p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">{banner ? "Edit banner" : "New banner"}</h3>
            {banner && <Link href="/admin/content" className="text-sm underline">Cancel</Link>}
          </div>
          <BannerForm banner={banner} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="grid content-start gap-3">
          <h2 className="text-lg font-semibold">Customer reviews</h2>
          {reviews.length === 0 && <p className="card p-5 text-sm text-muted">No reviews yet. The homepage reviews section stays hidden until you add one.</p>}
          {reviews.map((r) => (
            <div key={r.id} className="card flex flex-wrap items-start gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm">“{r.quote}”</p>
                <p className="mt-1 text-xs text-muted">— {r.name}{r.location && `, ${r.location}`} · {"★".repeat(r.rating)}</p>
              </div>
              <StatusBadge status={r.status} />
              <Link className="btn btn-ghost btn-sm" href={`/admin/content?review=${r.id}`}>Edit</Link>
              <form action={deleteTestimonial}><input type="hidden" name="id" value={r.id} /><SubmitButton className="btn btn-danger btn-sm" confirm="Delete this review?">Delete</SubmitButton></form>
            </div>
          ))}
        </div>
        <div className="card content-start p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">{review ? "Edit review" : "New review"}</h3>
            {review && <Link href="/admin/content" className="text-sm underline">Cancel</Link>}
          </div>
          <TestimonialForm t={review} />
        </div>
      </section>
    </div>
  );
}
