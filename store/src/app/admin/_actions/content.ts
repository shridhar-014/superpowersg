"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { deleteStoredImage, storageKeyFromUrl, storeImage, UploadError } from "@/lib/storage";
import { bannerSchema, couponSchema, fieldErrors, formToObject, idField, testimonialSchema } from "@/lib/validation";

const optionalId = (fd: FormData) => {
  const v = fd.get("id");
  const n = v ? Number(v) : null;
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
};

// ───────────── coupons ─────────────

export async function saveCoupon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = optionalId(fd);
  const parsed = couponSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const fields = {
    code: d.code, description: d.description, discount_type: d.discount_type, discount_value: d.discount_value,
    min_order_amount: d.min_order_amount || "0", max_discount: d.max_discount, usage_limit: d.usage_limit,
    starts_at: d.starts_at, expiry_date: d.expiry_date, status: d.status,
  };
  try {
    await sql.begin(async (tx) => {
      if (id) await tx`update coupons set ${tx(fields)} where id = ${id}`;
      else await tx`insert into coupons ${tx(fields)}`;
      await audit(tx, admin, id ? "coupon.update" : "coupon.create", "coupon", id ?? d.code, { code: d.code, type: d.discount_type, value: d.discount_value, status: d.status }, await clientIp());
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { message: "Please fix the highlighted fields.", errors: { code: "A coupon with this code already exists." } };
    throw e;
  }
  revalidatePath("/admin/coupons");
  if (id) redirect("/admin/coupons?saved=1");
  return { ok: true, message: `Coupon ${d.code} created.` };
}

export async function toggleCoupon(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const [c] = await sql<{ code: string; status: string }[]>`
    update coupons set status = case when status = 'active' then 'inactive' else 'active' end where id = ${id} returning code, status`;
  if (c) await audit(sql, admin, "coupon.status", "coupon", id, { code: c.code, status: c.status }, await clientIp());
  revalidatePath("/admin/coupons");
}

export async function deleteCoupon(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const [c] = await sql<{ code: string }[]>`delete from coupons where id = ${id} returning code`;
  if (c) await audit(sql, admin, "coupon.delete", "coupon", id, { code: c.code }, await clientIp());
  revalidatePath("/admin/coupons");
}

// ───────────── banners ─────────────

export async function saveBanner(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = optionalId(fd);
  const parsed = bannerSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const image = fd.get("image");
  let uploaded: { url: string; path: string } | null = null;
  if (image instanceof File && image.size > 0) {
    try {
      uploaded = await storeImage(image, "banners");
    } catch (e) {
      if (e instanceof UploadError) return { message: e.message, errors: { image: e.message } };
      throw e;
    }
  }
  let old: string | null = null;
  await sql.begin(async (tx) => {
    if (id) {
      const [cur] = await tx<{ image_url: string | null }[]>`select image_url from banners where id = ${id} for update`;
      const imageUrl = uploaded ? uploaded.url : cur?.image_url ?? null;
      if (uploaded && cur?.image_url) old = cur.image_url;
      await tx`update banners set ${tx({ ...parsed.data, image_url: imageUrl })} where id = ${id}`;
    } else {
      await tx`insert into banners ${tx({ ...parsed.data, image_url: uploaded?.url ?? null })}`;
    }
    await audit(tx, admin, id ? "banner.update" : "banner.create", "banner", id, { title: parsed.data.title, status: parsed.data.status }, await clientIp());
  });
  if (old) await deleteStoredImage(storageKeyFromUrl(old));
  revalidatePath("/", "layout");
  if (id) redirect("/admin/content?saved=1");
  return { ok: true, message: "Banner added." };
}

export async function deleteBanner(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const [b] = await sql<{ title: string; image_url: string | null }[]>`delete from banners where id = ${id} returning title, image_url`;
  if (b) {
    await deleteStoredImage(storageKeyFromUrl(b.image_url));
    await audit(sql, admin, "banner.delete", "banner", id, { title: b.title }, await clientIp());
  }
  revalidatePath("/", "layout");
}

// ───────────── testimonials ─────────────

export async function saveTestimonial(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = optionalId(fd);
  const parsed = testimonialSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  await sql.begin(async (tx) => {
    if (id) await tx`update testimonials set ${tx(parsed.data)} where id = ${id}`;
    else await tx`insert into testimonials ${tx(parsed.data)}`;
    await audit(tx, admin, id ? "testimonial.update" : "testimonial.create", "testimonial", id, { name: parsed.data.name }, await clientIp());
  });
  revalidatePath("/", "layout");
  if (id) redirect("/admin/content?saved=1");
  return { ok: true, message: "Review added." };
}

export async function deleteTestimonial(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const [t] = await sql<{ name: string }[]>`delete from testimonials where id = ${id} returning name`;
  if (t) await audit(sql, admin, "testimonial.delete", "testimonial", id, { name: t.name }, await clientIp());
  revalidatePath("/", "layout");
}
