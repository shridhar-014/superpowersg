"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql, type Tx } from "@/lib/db";
import { applyStockChange, StockError } from "@/lib/inventory";
import { clientIp } from "@/lib/request";
import { uniqueSlug } from "@/lib/slug";
import { deleteStoredImage, filesFrom, storeImage, UploadError, type StoredImage } from "@/lib/storage";
import { fieldErrors, formToObject, idField, productSchema, variantRowSchema } from "@/lib/validation";

const MAX_IMAGES = 10;

type PgError = { code?: string; constraint_name?: string };

function uniqueViolation(e: unknown): ActionState | null {
  const err = e as PgError;
  if (err?.code !== "23505") return null;
  const c = err.constraint_name ?? "";
  if (c.includes("products_slug")) return { message: "Please fix the highlighted field.", errors: { slug: "Another product already uses this URL slug." } };
  if (c.includes("products_sku")) return { message: "Please fix the highlighted field.", errors: { sku: "Another product already uses this SKU." } };
  if (c.includes("variants_sku")) return { message: "A variant SKU is already used by another product.", errors: { variants: "Variant SKUs must be unique across the store." } };
  if (c.includes("product_variants")) return { message: "Two variants have the same size and colour.", errors: { variants: "Each size/colour combination can appear only once." } };
  return { message: "That value is already in use." };
}

export async function saveProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const ip = await clientIp();
  const id = fd.get("id") ? Number(fd.get("id")) : null;
  if (id !== null && !(Number.isInteger(id) && id > 0)) return { message: "Invalid product." };

  const parsed = productSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const data = parsed.data;

  let variants: z.infer<typeof variantRowSchema>[] = [];
  try {
    const raw = JSON.parse(String(fd.get("variants_json") || "[]"));
    const v = z.array(variantRowSchema).max(100).safeParse(raw);
    if (!v.success) return { message: v.error.issues[0]?.message ?? "Invalid variants.", errors: { variants: v.error.issues[0]?.message ?? "Invalid variants." } };
    variants = v.data;
  } catch {
    return { message: "Invalid variants data." };
  }
  const combos = new Set(variants.map((v) => `${v.size ?? ""}|${v.colour ?? ""}`));
  if (combos.size !== variants.length) return { message: "Two variants have the same size and colour.", errors: { variants: "Each size/colour combination can appear only once." } };
  const vskus = new Set(variants.map((v) => v.sku));
  if (vskus.size !== variants.length) return { message: "Variant SKUs must be unique.", errors: { variants: "Variant SKUs must be unique." } };

  const [cat] = await sql<{ id: number }[]>`select id from categories where id = ${data.category_id} and parent_category_id is null`;
  if (!cat) return { message: "Please fix the highlighted fields.", errors: { category_id: "Choose a main category." } };
  if (data.subcategory_id) {
    const [sub] = await sql`select 1 from categories where id = ${data.subcategory_id} and parent_category_id = ${data.category_id}`;
    if (!sub) return { message: "Please fix the highlighted fields.", errors: { subcategory_id: "That sub-category belongs to a different category." } };
  }

  const files = filesFrom(fd, "images");
  if (id) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from product_images where product_id = ${id}`;
    if (n + files.length > MAX_IMAGES) return { message: `A product can have at most ${MAX_IMAGES} images.`, errors: { images: `Remove some images first (max ${MAX_IMAGES}).` } };
  } else if (files.length > MAX_IMAGES) {
    return { message: `A product can have at most ${MAX_IMAGES} images.`, errors: { images: `Max ${MAX_IMAGES} images.` } };
  }

  // Upload first (outside the transaction); roll uploads back if the DB write fails.
  const uploaded: StoredImage[] = [];
  try {
    for (const f of files) uploaded.push(await storeImage(f, "products"));
  } catch (e) {
    await Promise.all(uploaded.map((u) => deleteStoredImage(u.path)));
    if (e instanceof UploadError) return { message: e.message, errors: { images: e.message } };
    throw e;
  }

  let productId: number;
  try {
    productId = await sql.begin(async (tx) => {
      const slug = data.slug ? data.slug : await uniqueSlug(tx, "products", data.name, id);
      const fields = {
        name: data.name, slug, sku: data.sku, short_description: data.short_description, description: data.description,
        category_id: data.category_id, subcategory_id: data.subcategory_id, brand: data.brand, price: data.price,
        discounted_price: data.discounted_price, low_stock_threshold: data.low_stock_threshold, status: data.status,
        is_featured: data.is_featured, is_bestseller: data.is_bestseller, meta_title: data.meta_title,
        meta_description: data.meta_description,
      };

      let pid: number;
      let isNew = false;
      if (id) {
        const [existing] = await tx<{ id: number }[]>`select id from products where id = ${id} for update`;
        if (!existing) throw new ActionError("This product no longer exists.");
        await tx`update products set ${tx(fields)} where id = ${id}`;
        pid = id;
      } else {
        const [row] = await tx<{ id: number }[]>`insert into products ${tx({ ...fields, stock_quantity: 0 })} returning id`;
        pid = row.id;
        isNew = true;
      }

      await syncVariantsAndStock(tx, pid, variants, data.stock_quantity, isNew, admin.userId);

      if (uploaded.length) {
        const [{ max }] = await tx<{ max: number }[]>`select coalesce(max(display_order), -1)::int as max from product_images where product_id = ${pid}`;
        for (const [i, u] of uploaded.entries()) {
          await tx`insert into product_images (product_id, image_url, storage_path, alt_text, display_order)
                   values (${pid}, ${u.url}, ${u.path}, ${data.name}, ${max + 1 + i})`;
        }
      }

      await audit(tx, admin, isNew ? "product.create" : "product.update", "product", pid, {
        name: data.name, sku: data.sku, price: data.price, sale: data.discounted_price, status: data.status,
        variants: variants.length, images_added: uploaded.length,
      }, ip);
      return pid;
    });
  } catch (e) {
    await Promise.all(uploaded.map((u) => deleteStoredImage(u.path)));
    if (e instanceof ActionError || e instanceof StockError) return { message: e.message };
    const uv = uniqueViolation(e);
    if (uv) return uv;
    throw e;
  }

  revalidatePath("/", "layout");
  // Redirect (rather than returning a message) so the form reloads with the saved
  // values and an empty file picker; the banner confirms the save.
  redirect(`/admin/products/${productId}?${id ? "saved" : "created"}=${Date.now()}`);
}

class ActionError extends Error {}

async function syncVariantsAndStock(
  tx: Tx,
  productId: number,
  submitted: z.infer<typeof variantRowSchema>[],
  productStock: number,
  isNew: boolean,
  userId: number,
) {
  const existing = await tx<{ id: number; stock_quantity: number }[]>`
    select id, stock_quantity from product_variants where product_id = ${productId} for update`;
  const existingIds = new Set(existing.map((v) => v.id));

  for (const v of submitted) if (v.id && !existingIds.has(v.id)) throw new ActionError("A variant does not belong to this product.");

  // Switching from a single stock figure to per-size stock: zero the product-level stock with a log entry.
  if (existing.length === 0 && submitted.length > 0) {
    const [{ stock_quantity }] = await tx<{ stock_quantity: number }[]>`select stock_quantity from products where id = ${productId}`;
    if (stock_quantity > 0)
      await applyStockChange(tx, { productId, variantId: null, delta: -stock_quantity, type: "adjustment", remarks: "Stock moved to sizes/colours", userId });
  }

  const keep = new Set(submitted.filter((v) => v.id).map((v) => v.id!));
  for (const old of existing) {
    if (keep.has(old.id)) continue;
    if (old.stock_quantity > 0)
      await applyStockChange(tx, { productId, variantId: old.id, delta: -old.stock_quantity, type: "adjustment", remarks: "Variant removed", userId });
    await tx`delete from product_variants where id = ${old.id}`;
  }

  for (const v of submitted) {
    const attrs = { size: v.size, colour: v.colour, sku: v.sku, price: v.price, is_active: v.is_active };
    if (v.id) {
      await tx`update product_variants set ${tx(attrs)} where id = ${v.id}`;
      const before = existing.find((e) => e.id === v.id)!.stock_quantity;
      const delta = v.stock_quantity - before;
      if (delta !== 0)
        await applyStockChange(tx, { productId, variantId: v.id, delta, type: "adjustment", remarks: "Updated in product form", userId });
    } else {
      const [row] = await tx<{ id: number }[]>`insert into product_variants ${tx({ ...attrs, product_id: productId, stock_quantity: 0 })} returning id`;
      if (v.stock_quantity > 0)
        await applyStockChange(tx, { productId, variantId: row.id, delta: v.stock_quantity, type: "initial", remarks: "Opening stock", userId });
    }
  }

  if (submitted.length === 0) {
    const [{ stock_quantity }] = await tx<{ stock_quantity: number }[]>`select stock_quantity from products where id = ${productId}`;
    const delta = productStock - stock_quantity;
    if (delta !== 0)
      await applyStockChange(tx, {
        productId, variantId: null, delta, type: isNew ? "initial" : "adjustment",
        remarks: isNew ? "Opening stock" : "Updated in product form", userId,
      });
  }
}

export async function deleteProduct(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const paths = await sql.begin(async (tx) => {
    const [p] = await tx<{ name: string; sku: string }[]>`select name, sku from products where id = ${id} for update`;
    if (!p) return [];
    const imgs = await tx<{ storage_path: string | null }[]>`select storage_path from product_images where product_id = ${id}`;
    await tx`delete from products where id = ${id}`;
    await audit(tx, admin, "product.delete", "product", id, { name: p.name, sku: p.sku }, await clientIp());
    return imgs.map((i) => i.storage_path);
  });
  await Promise.all(paths.map((p) => deleteStoredImage(p)));
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

export async function setProductStatus(fd: FormData) {
  const admin = await requireAdmin();
  const id = idField.parse(fd.get("id"));
  const status = z.enum(["active", "inactive", "draft"]).parse(fd.get("status"));
  await sql.begin(async (tx) => {
    const [p] = await tx`update products set status = ${status} where id = ${id} returning name`;
    if (p) await audit(tx, admin, "product.status", "product", id, { status }, await clientIp());
  });
  revalidatePath("/", "layout");
}

export async function deleteProductImage(fd: FormData) {
  const admin = await requireAdmin();
  const imageId = idField.parse(fd.get("image_id"));
  const [img] = await sql<{ product_id: number; storage_path: string | null }[]>`
    delete from product_images where id = ${imageId} returning product_id, storage_path`;
  if (!img) return;
  await deleteStoredImage(img.storage_path);
  await audit(sql, admin, "product.image_delete", "product", img.product_id, { image_id: imageId }, await clientIp());
  revalidatePath("/", "layout");
}

export async function makePrimaryImage(fd: FormData) {
  const admin = await requireAdmin();
  const imageId = idField.parse(fd.get("image_id"));
  await sql.begin(async (tx) => {
    const [img] = await tx<{ product_id: number }[]>`select product_id from product_images where id = ${imageId}`;
    if (!img) return;
    await tx`update product_images set display_order = display_order + 1 where product_id = ${img.product_id}`;
    await tx`update product_images set display_order = 0 where id = ${imageId}`;
    await audit(tx, admin, "product.image_primary", "product", img.product_id, { image_id: imageId }, await clientIp());
  });
  revalidatePath("/", "layout");
}
