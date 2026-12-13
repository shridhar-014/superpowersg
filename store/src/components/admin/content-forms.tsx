"use client";

import { saveBanner, saveCoupon, saveTestimonial } from "@/app/admin/_actions/content";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import { resizeImage } from "@/lib/client/resize-image";

export type CouponData = {
  id: number; code: string; description: string | null; discount_type: string; discount_value: string; min_order_amount: string;
  max_discount: string | null; usage_limit: number | null; starts_at: string | null; expiry_date: string | null; status: string;
};

export function CouponForm({ coupon }: { coupon?: CouponData }) {
  const { state, pending, onSubmit } = useActionForm(saveCoupon);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate key={coupon?.id ?? "new"}>
      {coupon && <input type="hidden" name="id" value={coupon.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" name="code" required defaultValue={coupon?.code} state={state} placeholder="e.g. SCHOOL15" maxLength={32} className="uppercase" />
        <Field label="Status" name="status" state={state}>
          <select name="status" className="select" defaultValue={coupon?.status ?? "active"}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Description" name="description" defaultValue={coupon?.description ?? ""} state={state} maxLength={200} placeholder="Shown to customers when applied" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Type" name="discount_type" state={state}>
          <select name="discount_type" className="select" defaultValue={coupon?.discount_type ?? "percentage"}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed amount (₹)</option>
          </select>
        </Field>
        <Field label="Value" name="discount_value" required inputMode="decimal" defaultValue={coupon?.discount_value} state={state} />
        <Field label="Max discount (₹)" name="max_discount" inputMode="decimal" defaultValue={coupon?.max_discount ?? ""} state={state} hint="For % coupons" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Minimum order (₹)" name="min_order_amount" inputMode="decimal" defaultValue={coupon?.min_order_amount ?? "0"} state={state} />
        <Field label="Total uses allowed" name="usage_limit" type="number" min={1} defaultValue={coupon?.usage_limit ?? ""} state={state} hint="Empty = unlimited" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts on" name="starts_at" type="date" defaultValue={coupon?.starts_at ?? ""} state={state} />
        <Field label="Expires after" name="expiry_date" type="date" defaultValue={coupon?.expiry_date ?? ""} state={state} hint="Valid through the end of this day (IST)" />
      </div>
      <SubmitButton className="btn btn-ember" pending={pending} pendingText="Saving…">{coupon ? "Save coupon" : "Create coupon"}</SubmitButton>
    </form>
  );
}

export type BannerData = { id: number; title: string; subtitle: string | null; image_url: string | null; cta_label: string | null; cta_href: string | null; status: string; sort_order: number };

export function BannerForm({ banner }: { banner?: BannerData }) {
  const { state, pending, onSubmit } = useActionForm(saveBanner, async (fd) => {
    const img = fd.get("image");
    if (img instanceof File && img.size > 0) fd.set("image", await resizeImage(img, 2000));
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate key={banner?.id ?? "new"}>
      {banner && <input type="hidden" name="id" value={banner.id} />}
      <FormMessage state={state} />
      <Field label="Headline" name="title" required defaultValue={banner?.title} state={state} maxLength={120} />
      <Field label="Sub-text" name="subtitle" defaultValue={banner?.subtitle ?? ""} state={state} maxLength={240} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Button text" name="cta_label" defaultValue={banner?.cta_label ?? ""} state={state} maxLength={40} placeholder="Shop now" />
        <Field label="Button link" name="cta_href" defaultValue={banner?.cta_href ?? ""} state={state} placeholder="/category/cricket" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status" name="status" state={state}>
          <select name="status" className="select" defaultValue={banner?.status ?? "active"}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Sort order" name="sort_order" type="number" defaultValue={banner?.sort_order ?? 0} state={state} />
      </div>
      <Field label={banner?.image_url ? "Replace image" : "Image"} name="image" state={state} hint="Wide photo, at least 1600 px across.">
        <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/avif" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white" />
      </Field>
      <SubmitButton className="btn btn-ember" pending={pending} pendingText="Saving…">{banner ? "Save banner" : "Add banner"}</SubmitButton>
    </form>
  );
}

export type TestimonialData = { id: number; name: string; location: string | null; quote: string; rating: number; status: string; sort_order: number };

export function TestimonialForm({ t }: { t?: TestimonialData }) {
  const { state, pending, onSubmit } = useActionForm(saveTestimonial);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate key={t?.id ?? "new"}>
      {t && <input type="hidden" name="id" value={t.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Customer / team name" name="name" required defaultValue={t?.name} state={state} maxLength={80} />
        <Field label="Location or role" name="location" defaultValue={t?.location ?? ""} state={state} maxLength={80} placeholder="e.g. Coach, Ranchi" />
      </div>
      <Field label="What they said" name="quote" required state={state}>
        <textarea name="quote" className="textarea" maxLength={600} defaultValue={t?.quote} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Rating" name="rating" state={state}>
          <select name="rating" className="select" defaultValue={t?.rating ?? 5}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
          </select>
        </Field>
        <Field label="Status" name="status" state={state}>
          <select name="status" className="select" defaultValue={t?.status ?? "active"}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Sort order" name="sort_order" type="number" defaultValue={t?.sort_order ?? 0} state={state} />
      </div>
      <p className="hint">Only publish genuine feedback you have permission to use.</p>
      <SubmitButton className="btn btn-ember" pending={pending} pendingText="Saving…">{t ? "Save review" : "Add review"}</SubmitButton>
    </form>
  );
}
