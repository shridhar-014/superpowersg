"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addToCart } from "@/app/(shop)/_actions/cart";
import { FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import { formatINR } from "@/lib/money";

type Variant = { id: number; size: string | null; colour: string | null; price: number | null; stock: number };

export default function AddToCart({ productId, basePrice, mrp, stock, variants }: { productId: number; basePrice: number; mrp: number; stock: number; variants: Variant[] }) {
  const { state, pending, onSubmit } = useActionForm(addToCart);
  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size).filter(Boolean))] as string[], [variants]);
  const colours = useMemo(() => [...new Set(variants.map((v) => v.colour).filter(Boolean))] as string[], [variants]);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0] : null);
  const [colour, setColour] = useState<string | null>(colours.length === 1 ? colours[0] : null);
  const [qty, setQty] = useState(1);

  const hasVariants = variants.length > 0;
  const selected = hasVariants
    ? variants.find((v) => (sizes.length ? v.size === size : true) && (colours.length ? v.colour === colour : true)) ?? null
    : null;
  const available = hasVariants ? (selected?.stock ?? 0) : stock;
  const price = selected?.price ?? basePrice;
  const maxQty = Math.max(1, Math.min(available, 100));
  const needsChoice = hasVariants && !selected;
  const soldOut = hasVariants ? variants.every((v) => v.stock <= 0) : stock <= 0;

  const stockFor = (s: string | null, c: string | null) =>
    variants.filter((v) => (s === null || v.size === s) && (c === null || v.colour === c)).reduce((n, v) => n + v.stock, 0);

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <input type="hidden" name="product_id" value={productId} />
      <input type="hidden" name="variant_id" value={selected?.id ?? 0} />

      {hasVariants && selected?.price != null && selected.price !== basePrice && (
        <p className="text-sm">Price for this option: <b>{formatINR(price)}</b>{mrp > price && <s className="ml-2 text-muted">{formatINR(mrp)}</s>}</p>
      )}

      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Size{size && <span className="font-normal text-muted"> — {size}</span>}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const left = stockFor(s, colours.length ? colour : null);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setSize(s); setQty(1); }}
                  aria-pressed={size === s}
                  disabled={left <= 0}
                  className={`min-w-12 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:text-muted disabled:line-through ${size === s ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {colours.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Colour{colour && <span className="font-normal text-muted"> — {colour}</span>}</legend>
          <div className="flex flex-wrap gap-2">
            {colours.map((c) => {
              const left = stockFor(sizes.length ? size : null, c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setColour(c); setQty(1); }}
                  aria-pressed={colour === c}
                  disabled={left <= 0}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:text-muted disabled:line-through ${colour === c ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center rounded-full border border-line" role="group" aria-label="Quantity">
          <button type="button" className="grid size-11 place-items-center text-lg disabled:text-muted" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
          <input
            name="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={maxQty}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))}
            className="w-12 bg-transparent text-center font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            aria-label="Quantity"
          />
          <button type="button" className="grid size-11 place-items-center text-lg disabled:text-muted" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">+</button>
        </div>
        <p className="text-sm" aria-live="polite">
          {soldOut ? (
            <span className="font-semibold text-ember-deep">Out of stock</span>
          ) : needsChoice ? (
            <span className="text-muted">Choose {sizes.length && !size ? "a size" : "a colour"}</span>
          ) : available <= 0 ? (
            <span className="font-semibold text-ember-deep">This option is out of stock</span>
          ) : available <= 5 ? (
            <span className="font-semibold text-warn">Only {available} left</span>
          ) : (
            <span className="font-semibold text-ok">In stock</span>
          )}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SubmitButton pending={pending} name="intent" value="cart" className="btn btn-primary !py-3.5" disabled={soldOut || needsChoice || available <= 0}>
          Add to cart
        </SubmitButton>
        <SubmitButton pending={pending} name="intent" value="buy" className="btn btn-ember !py-3.5" disabled={soldOut || needsChoice || available <= 0}>
          Buy now
        </SubmitButton>
      </div>
      <FormMessage state={state} />
      {state?.ok && <Link href="/cart" className="text-sm font-semibold underline">View cart & checkout →</Link>}
    </form>
  );
}
