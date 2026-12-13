"use client";

import { useState } from "react";
import { deleteCategory } from "@/app/admin/_actions/categories";
import { FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export default function CategoryDelete({
  id,
  name,
  productCount,
  subCount,
  isSub,
  targets,
}: {
  id: number;
  name: string;
  productCount: number;
  subCount: number;
  isSub: boolean;
  targets: { id: number; name: string }[];
}) {
  const { state, pending, onSubmit } = useActionForm(deleteCategory);
  const [mode, setMode] = useState<"move" | "delete_products">("move");

  if (subCount > 0)
    return (
      <p className="text-sm text-muted">
        This category has {subCount} sub-categor{subCount === 1 ? "y" : "ies"}. Delete them or move them to another category before deleting “{name}”.
      </p>
    );

  return (
    <form
      onSubmit={(e) => {
        if (productCount === 0 && !window.confirm(`Delete the category “${name}”?`)) return e.preventDefault();
        if (productCount > 0 && mode === "delete_products" && !window.confirm(`Permanently delete “${name}” AND its ${productCount} products?`)) return e.preventDefault();
        onSubmit(e);
      }}
      className="grid gap-4"
    >
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      {productCount === 0 ? (
        <input type="hidden" name="mode" value="empty" />
      ) : (
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm">
            “{name}” contains <strong>{productCount} product{productCount === 1 ? "" : "s"}</strong>. What should happen to {productCount === 1 ? "it" : "them"}?
          </legend>
          <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
            <input type="radio" name="mode" value="move" checked={mode === "move"} onChange={() => setMode("move")} className="mt-1 accent-ink" />
            <span className="grid flex-1 gap-2">
              <span className="font-medium">Move them to another {isSub ? "sub-category" : "category"} (recommended)</span>
              <select name="target_id" className="select" disabled={mode !== "move"} defaultValue="">
                {isSub ? <option value="">No sub-category (keep in main category)</option> : <option value="">Choose…</option>}
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-[#f3c2b9] p-3 text-sm">
            <input type="radio" name="mode" value="delete_products" checked={mode === "delete_products"} onChange={() => setMode("delete_products")} className="mt-1 accent-ink" />
            <span className="grid flex-1 gap-2">
              <span className="font-medium text-ember-deep">Delete the products too (cannot be undone)</span>
              <input name="confirm_text" className="input" placeholder="Type DELETE to confirm" disabled={mode !== "delete_products"} autoComplete="off" />
            </span>
          </label>
        </fieldset>
      )}
      <SubmitButton className="btn btn-danger" pending={pending} pendingText="Deleting…">
        Delete category
      </SubmitButton>
    </form>
  );
}
