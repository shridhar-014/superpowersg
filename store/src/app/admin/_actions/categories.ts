"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { uniqueSlug } from "@/lib/slug";
import { deleteStoredImage, storageKeyFromUrl, storeImage, UploadError } from "@/lib/storage";
import { categorySchema, fieldErrors, formToObject } from "@/lib/validation";

export async function saveCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = fd.get("id") ? Number(fd.get("id")) : null;
  if (id !== null && !(Number.isInteger(id) && id > 0)) return { message: "Invalid category." };

  const parsed = categorySchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const data = parsed.data;

  if (data.parent_category_id) {
    if (data.parent_category_id === id) return { errors: { parent_category_id: "A category cannot be its own parent." }, message: "Please fix the highlighted fields." };
    const [parent] = await sql`select 1 from categories where id = ${data.parent_category_id} and parent_category_id is null`;
    if (!parent) return { errors: { parent_category_id: "Choose a main category as the parent." }, message: "Please fix the highlighted fields." };
    if (id) {
      const [child] = await sql`select 1 from categories where parent_category_id = ${id} limit 1`;
      if (child) return { errors: { parent_category_id: "This category has its own sub-categories, so it must stay a main category." }, message: "Please fix the highlighted fields." };
    }
  }

  const image = fd.get("image");
  let uploaded: { url: string; path: string } | null = null;
  if (image instanceof File && image.size > 0) {
    try {
      uploaded = await storeImage(image, "categories");
    } catch (e) {
      if (e instanceof UploadError) return { message: e.message, errors: { image: e.message } };
      throw e;
    }
  }
  const removeImage = fd.get("remove_image") === "on";

  let savedId: number;
  let oldImage: string | null = null;
  try {
    savedId = await sql.begin(async (tx) => {
      const slug = data.slug ? data.slug : await uniqueSlug(tx, "categories", data.name, id);
      // A new category with no sort order goes to the end of its list.
      let sortOrder = data.sort_order;
      if (!id && String(fd.get("sort_order") ?? "").trim() === "") {
        const [{ next }] = await tx<{ next: number }[]>`
          select coalesce(max(sort_order), 0) + 10 as next from categories where parent_category_id is not distinct from ${data.parent_category_id}`;
        sortOrder = Math.min(next, 10000);
      }
      const fields = {
        name: data.name, slug, description: data.description, parent_category_id: data.parent_category_id,
        status: data.status, sort_order: sortOrder,
      };
      let cid: number;
      if (id) {
        const [cur] = await tx<{ image_url: string | null }[]>`select image_url from categories where id = ${id} for update`;
        if (!cur) throw new Error("gone");
        const imageUrl = uploaded ? uploaded.url : removeImage ? null : cur.image_url;
        if (imageUrl !== cur.image_url) oldImage = cur.image_url;
        await tx`update categories set ${tx({ ...fields, image_url: imageUrl })} where id = ${id}`;
        cid = id;
      } else {
        const [row] = await tx<{ id: number }[]>`insert into categories ${tx({ ...fields, image_url: uploaded?.url ?? null })} returning id`;
        cid = row.id;
      }
      await audit(tx, admin, id ? "category.update" : "category.create", "category", cid, { name: data.name, slug, status: data.status }, await clientIp());
      return cid;
    });
  } catch (e) {
    if (uploaded) await deleteStoredImage(uploaded.path);
    if ((e as { code?: string }).code === "23505") return { message: "Please fix the highlighted fields.", errors: { slug: "Another category already uses this URL slug." } };
    if ((e as Error).message === "gone") return { message: "This category no longer exists." };
    throw e;
  }
  if (oldImage) await deleteStoredImage(storageKeyFromUrl(oldImage));

  revalidatePath("/", "layout");
  redirect(`/admin/categories/${savedId}?${id ? "saved" : "created"}=${Date.now()}`);
}

/**
 * Deleting a category is blocked while it holds products, unless the admin
 * either moves them to another category or explicitly confirms deleting them
 * by typing DELETE.
 */
export async function deleteCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { message: "Invalid category." };
  const mode = String(fd.get("mode") ?? "empty");
  const targetId = fd.get("target_id") ? Number(fd.get("target_id")) : null;

  let image: string | null = null;
  let productImages: (string | null)[] = [];
  try {
    await sql.begin(async (tx) => {
      const [cat] = await tx<{ id: number; name: string; parent_category_id: number | null; image_url: string | null }[]>`
        select id, name, parent_category_id, image_url from categories where id = ${id} for update`;
      if (!cat) throw new Msg("This category no longer exists.");
      image = cat.image_url;

      const [{ subs }] = await tx<{ subs: number }[]>`select count(*)::int as subs from categories where parent_category_id = ${id}`;
      if (subs > 0) throw new Msg(`Move or delete its ${subs} sub-categor${subs === 1 ? "y" : "ies"} first.`);

      const isSub = cat.parent_category_id !== null;
      const [{ n }] = await tx<{ n: number }[]>`
        select count(*)::int as n from products where ${isSub ? tx`subcategory_id = ${id}` : tx`category_id = ${id}`}`;

      if (n > 0) {
        if (mode === "move") {
          if (isSub) {
            // Sub-category: move products to a sibling sub-category, or just clear it (target = parent).
            if (targetId && targetId !== cat.parent_category_id) {
              const [t] = await tx`select 1 from categories where id = ${targetId} and parent_category_id = ${cat.parent_category_id}`;
              if (!t) throw new Msg("Choose a sub-category of the same main category.");
              await tx`update products set subcategory_id = ${targetId} where subcategory_id = ${id}`;
            } else {
              await tx`update products set subcategory_id = null where subcategory_id = ${id}`;
            }
          } else {
            if (!targetId || targetId === id) throw new Msg("Choose the category to move the products to.");
            const [t] = await tx`select 1 from categories where id = ${targetId} and parent_category_id is null`;
            if (!t) throw new Msg("Choose a main category to move the products to.");
            await tx`update products set category_id = ${targetId}, subcategory_id = null where category_id = ${id}`;
          }
          await audit(tx, admin, "category.reassign_products", "category", id, { count: n, target: targetId }, await clientIp());
        } else if (mode === "delete_products") {
          if (String(fd.get("confirm_text") ?? "").trim() !== "DELETE") throw new Msg('Type DELETE (in capitals) to confirm deleting the products.');
          const where = isSub ? tx`subcategory_id = ${id}` : tx`category_id = ${id}`;
          productImages = (await tx<{ storage_path: string | null }[]>`
            select i.storage_path from product_images i join products p on p.id = i.product_id where ${where}`).map((r) => r.storage_path);
          const deleted = await tx<{ id: number; name: string }[]>`delete from products where ${where} returning id, name`;
          await audit(tx, admin, "category.delete_products", "category", id, { count: deleted.length, products: deleted.map((d) => d.name).slice(0, 50) }, await clientIp());
        } else {
          throw new Msg(`This category contains ${n} product${n === 1 ? "" : "s"}. Move them or confirm deleting them first.`);
        }
      }

      await tx`delete from categories where id = ${id}`;
      await audit(tx, admin, "category.delete", "category", id, { name: cat.name }, await clientIp());
    });
  } catch (e) {
    if (e instanceof Msg) return { message: e.message };
    throw e;
  }
  await deleteStoredImage(storageKeyFromUrl(image));
  await Promise.all(productImages.map((p) => deleteStoredImage(p)));
  revalidatePath("/", "layout");
  redirect("/admin/categories?deleted=1");
}

class Msg extends Error {}
