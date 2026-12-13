import "server-only";
import type { Tx } from "./db";

export type MovementType = "initial" | "restock" | "sale" | "cancellation" | "return" | "adjustment" | "damage";

export class StockError extends Error {}

/**
 * Applies a stock delta to a product (or one of its variants) and records it in
 * inventory_logs. Must run inside a transaction. The CHECK (stock >= 0)
 * constraints make overselling impossible even if callers get it wrong.
 * Returns the new stock level of the row that changed.
 */
export async function applyStockChange(
  tx: Tx,
  input: {
    productId: number;
    variantId: number | null;
    delta: number;
    type: MovementType;
    remarks?: string | null;
    orderId?: number | null;
    userId?: number | null;
  },
): Promise<number> {
  const { productId, variantId, delta, type } = input;
  if (!Number.isInteger(delta) || delta === 0) throw new StockError("Stock change must be a non-zero whole number.");

  let stockAfter: number;
  let name: string;
  let sku: string;

  // Lock order is always product → variant (same as checkout) so concurrent
  // stock changes can never deadlock each other.
  await tx`select 1 from products where id = ${productId} for update`;

  if (variantId) {
    const [v] = await tx<{ stock_quantity: number; sku: string; name: string; size: string | null; colour: string | null }[]>`
      select v.stock_quantity, v.sku, p.name, v.size, v.colour
        from product_variants v join products p on p.id = v.product_id
       where v.id = ${variantId} and v.product_id = ${productId}
       for update of v`;
    if (!v) throw new StockError("Variant not found.");
    if (v.stock_quantity + delta < 0) throw new StockError(`Not enough stock for ${v.name} (${[v.size, v.colour].filter(Boolean).join(" / ")}).`);
    const [u] = await tx<{ stock_quantity: number }[]>`
      update product_variants set stock_quantity = stock_quantity + ${delta} where id = ${variantId} returning stock_quantity`;
    stockAfter = u.stock_quantity;
    name = `${v.name} (${[v.size, v.colour].filter(Boolean).join(" / ")})`;
    sku = v.sku;
  } else {
    const [p] = await tx<{ stock_quantity: number; sku: string; name: string; has_variants: boolean }[]>`
      select p.stock_quantity, p.sku, p.name,
             exists (select 1 from product_variants v where v.product_id = p.id) as has_variants
        from products p where p.id = ${productId} for update`;
    if (!p) throw new StockError("Product not found.");
    if (p.has_variants) throw new StockError(`${p.name} has sizes/colours — change stock on a specific variant.`);
    if (p.stock_quantity + delta < 0) throw new StockError(`Not enough stock for ${p.name}.`);
    const [u] = await tx<{ stock_quantity: number }[]>`
      update products set stock_quantity = stock_quantity + ${delta} where id = ${productId} returning stock_quantity`;
    stockAfter = u.stock_quantity;
    name = p.name;
    sku = p.sku;
  }

  await tx`insert into inventory_logs (product_id, variant_id, product_name, sku, quantity_changed, stock_after,
                                       movement_type, remarks, order_id, created_by)
           values (${productId}, ${variantId}, ${name}, ${sku}, ${delta}, ${stockAfter}, ${type},
                   ${input.remarks ?? null}, ${input.orderId ?? null}, ${input.userId ?? null})`;
  return stockAfter;
}
