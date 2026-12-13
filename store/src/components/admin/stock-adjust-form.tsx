"use client";

import { useState } from "react";
import { adjustStock } from "@/app/admin/_actions/inventory";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export type StockProduct = { id: number; name: string; sku: string; stock: number; variants: { id: number; label: string; stock: number }[] };

export default function StockAdjustForm({ products, initialProduct }: { products: StockProduct[]; initialProduct?: number }) {
  const { state, pending, onSubmit } = useActionForm(adjustStock);
  const [productId, setProductId] = useState<number | "">(initialProduct ?? "");
  const product = products.find((p) => p.id === productId);
  const [variantId, setVariantId] = useState<number | "">("");
  const variant = product?.variants.find((v) => v.id === variantId);
  const current = variant ? variant.stock : product && product.variants.length === 0 ? product.stock : null;

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Product" name="product_id" state={state} required>
        <select name="product_id" className="select" value={productId} onChange={(e) => { setProductId(e.target.value ? Number(e.target.value) : ""); setVariantId(""); }}>
          <option value="">Choose a product…</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
        </select>
      </Field>
      {product && product.variants.length > 0 && (
        <Field label="Size / colour" name="variant_id" state={state} required>
          <select name="variant_id" className="select" value={variantId} onChange={(e) => setVariantId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Choose…</option>
            {product.variants.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.stock} in stock</option>)}
          </select>
        </Field>
      )}
      {current !== null && <p className="text-sm">Current stock: <strong>{current}</strong></p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Change" name="mode" state={state}>
          <select name="mode" className="select" defaultValue="add">
            <option value="add">Add to stock</option>
            <option value="remove">Remove from stock</option>
            <option value="set">Set exact count</option>
          </select>
        </Field>
        <Field label="Quantity" name="quantity" type="number" min={0} required state={state} />
      </div>
      <Field label="Reason" name="movement_type" state={state}>
        <select name="movement_type" className="select" defaultValue="restock">
          <option value="restock">New stock received</option>
          <option value="adjustment">Stock count correction</option>
          <option value="damage">Damaged / lost</option>
          <option value="return">Customer return</option>
        </select>
      </Field>
      <Field label="Remarks" name="remarks" state={state} maxLength={300} placeholder="Optional, e.g. supplier invoice no." />
      <SubmitButton className="btn btn-ember" pending={pending} pendingText="Saving…">Update stock</SubmitButton>
    </form>
  );
}
