"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { applyStockChange, StockError } from "@/lib/inventory";
import { clientIp } from "@/lib/request";
import { fieldErrors, formToObject, stockAdjustSchema } from "@/lib/validation";

export async function adjustStock(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = stockAdjustSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  try {
    const result = await sql.begin(async (tx) => {
      const [p] = await tx<{ name: string; has_variants: boolean }[]>`
        select name, exists (select 1 from product_variants v where v.product_id = p.id) as has_variants from products p where id = ${d.product_id}`;
      if (!p) throw new StockError("Product not found.");
      if (p.has_variants && !d.variant_id) throw new StockError("Choose which size/colour to adjust.");
      const [cur] = d.variant_id
        ? await tx<{ stock: number }[]>`select stock_quantity as stock from product_variants where id = ${d.variant_id} and product_id = ${d.product_id}`
        : await tx<{ stock: number }[]>`select stock_quantity as stock from products where id = ${d.product_id}`;
      if (!cur) throw new StockError("Variant not found.");
      const delta = d.mode === "add" ? d.quantity : d.mode === "remove" ? -d.quantity : d.quantity - cur.stock;
      if (delta === 0) throw new StockError("Nothing to change — stock is already at that level.");
      const after = await applyStockChange(tx, {
        productId: d.product_id, variantId: d.variant_id, delta, type: d.movement_type, remarks: d.remarks, userId: admin.userId,
      });
      await audit(tx, admin, "inventory.adjust", "product", d.product_id, { variant_id: d.variant_id, delta, after, type: d.movement_type, remarks: d.remarks }, await clientIp());
      return { name: p.name, delta, after };
    });
    revalidatePath("/", "layout");
    return { ok: true, message: `${result.name}: ${result.delta > 0 ? "+" : ""}${result.delta} → now ${result.after} in stock.` };
  } catch (e) {
    if (e instanceof StockError) return { message: e.message };
    throw e;
  }
}
