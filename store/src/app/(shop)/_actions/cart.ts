"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { readCart, writeCart, writeCoupon } from "@/lib/cart";
import { sql } from "@/lib/db";
import { MAX_LINES, MAX_QTY, quoteCart, releaseUnpaidOrders } from "@/lib/orders";
import type { ActionState } from "@/components/ui/form";

const lineSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  variant_id: z.coerce.number().int().min(0).default(0),
  quantity: z.coerce.number().int().min(0).max(MAX_QTY).default(1),
});

function parseLine(fd: FormData) {
  return lineSchema.safeParse({
    product_id: fd.get("product_id"),
    variant_id: fd.get("variant_id") || 0,
    quantity: fd.get("quantity") ?? 1,
  });
}

/** Adds an item after checking it's for sale and in stock (counting what's already in the cart). */
export async function addToCart(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = parseLine(fd);
  if (!parsed.success || parsed.data.quantity < 1) return { message: "Please choose a valid quantity." };
  const { product_id, variant_id, quantity } = parsed.data;
  await releaseUnpaidOrders(30).catch(() => 0); // return stock from abandoned online payments

  const [p] = await sql<{ name: string; stock_quantity: number; has_variants: boolean }[]>`
    select p.name, p.stock_quantity, exists (select 1 from product_variants v where v.product_id = p.id and v.is_active) as has_variants
      from products p join categories c on c.id = p.category_id
     where p.id = ${product_id} and p.status = 'active' and c.status = 'active'`;
  if (!p) return { message: "Sorry, this product is no longer available." };

  let available = p.stock_quantity;
  if (p.has_variants) {
    if (!variant_id) return { message: "Please choose a size / option first.", errors: { variant_id: "Choose an option." } };
    const [v] = await sql<{ stock_quantity: number }[]>`
      select stock_quantity from product_variants where id = ${variant_id} and product_id = ${product_id} and is_active`;
    if (!v) return { message: "That option is no longer available." };
    available = v.stock_quantity;
  } else if (variant_id) {
    return { message: "That option is no longer available." };
  }

  const cart = await readCart();
  const vid = p.has_variants ? variant_id : null;
  const existing = cart.find((l) => l.productId === product_id && l.variantId === vid);
  const wanted = (existing?.quantity ?? 0) + quantity;
  if (available <= 0) return { message: "Sorry, this is out of stock." };
  if (wanted > available) {
    return { message: existing ? `Only ${available} available — you already have ${existing.quantity} in your cart.` : `Only ${available} available.` };
  }
  if (!existing && cart.length >= MAX_LINES) return { message: "Your cart is full. Please check out or remove some items first." };
  if (wanted > MAX_QTY) return { message: `You can order up to ${MAX_QTY} of an item online. Contact us for bulk orders.` };

  const next = existing
    ? cart.map((l) => (l === existing ? { ...l, quantity: wanted } : l))
    : [...cart, { productId: product_id, variantId: vid, quantity }];
  await writeCart(next);

  if (fd.get("intent") === "buy") redirect("/checkout");
  return { ok: true, message: `Added to cart: ${p.name}` };
}

/** Sets a line's quantity (0 removes it). */
export async function updateCartLine(fd: FormData) {
  const parsed = parseLine(fd);
  if (!parsed.success) return;
  const { product_id, variant_id, quantity } = parsed.data;
  const vid = variant_id || null;
  const cart = await readCart();
  const next =
    quantity === 0
      ? cart.filter((l) => !(l.productId === product_id && l.variantId === vid))
      : cart.map((l) => (l.productId === product_id && l.variantId === vid ? { ...l, quantity } : l));
  await writeCart(next);
}

export async function removeCartLine(fd: FormData) {
  fd.set("quantity", "0");
  await updateCartLine(fd);
}

export async function applyCoupon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const code = String(fd.get("coupon_code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { message: "Enter a valid coupon code.", errors: { coupon_code: "Invalid code." } };
  const { totals } = await quoteCart(await readCart(), code);
  if (totals.couponError) return { message: totals.couponError, errors: { coupon_code: totals.couponError } };
  await writeCoupon(code);
  return { ok: true, message: `Coupon ${code} applied.` };
}

export async function removeCoupon() {
  await writeCoupon(null);
}

