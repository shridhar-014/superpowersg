"use client";

import Image from "next/image";
import { saveCategory } from "@/app/admin/_actions/categories";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import { resizeImage } from "@/lib/client/resize-image";

export type CategoryFormData = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  parent_category_id: number | null;
  status: string;
  sort_order: number;
};

export default function CategoryForm({
  category,
  parents,
  defaultParent,
}: {
  category?: CategoryFormData;
  parents: { id: number; name: string }[];
  defaultParent?: number | null;
}) {
  const { state, pending, onSubmit } = useActionForm(saveCategory, async (fd) => {
    const img = fd.get("image");
    if (img instanceof File && img.size > 0) fd.set("image", await resizeImage(img));
  });
  return (
    <form onSubmit={onSubmit} className="card grid gap-4 p-5" noValidate>
      {category && <input type="hidden" name="id" value={category.id} />}
      <FormMessage state={state} />
      <Field label="Name" name="name" required defaultValue={category?.name} state={state} maxLength={80} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Parent" name="parent_category_id" state={state} hint="Leave as 'None' for a main category.">
          <select name="parent_category_id" className="select" defaultValue={category?.parent_category_id ?? defaultParent ?? ""}>
            <option value="">None (main category)</option>
            {parents
              .filter((p) => p.id !== category?.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Status" name="status" state={state}>
          <select name="status" className="select" defaultValue={category?.status ?? "active"}>
            <option value="active">Active — visible</option>
            <option value="inactive">Inactive — hidden</option>
          </select>
        </Field>
      </div>
      <Field label="Description" name="description" state={state}>
        <textarea name="description" className="textarea" maxLength={2000} defaultValue={category?.description ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="URL slug" name="slug" defaultValue={category?.slug ?? ""} state={state} hint="Leave empty to generate from the name." maxLength={90} />
        <Field label="Sort order" name="sort_order" type="number" defaultValue={category?.sort_order ?? ""} placeholder="Auto — end of list" state={state} hint="Lower numbers appear first in menus." />
      </div>
      <Field label="Image" name="image" state={state} hint="Shown on the homepage and category page. JPG/PNG/WebP up to 8 MB.">
        <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/avif" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white" />
      </Field>
      {category?.image_url && (
        <div className="flex items-center gap-4">
          <div className="relative size-20 overflow-hidden rounded-xl bg-canvas">
            <Image src={category.image_url} alt="" fill sizes="80px" className="object-cover" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remove_image" className="size-4 accent-ink" /> Remove current image
          </label>
        </div>
      )}
      <SubmitButton className="btn btn-ember" pending={pending} pendingText="Saving…">
        {category ? "Save category" : "Create category"}
      </SubmitButton>
    </form>
  );
}
