import { sql } from "@/lib/db";
import type { CheckoutDetails } from "@/lib/orders";

export { sql };

/** Empties every store table (TRUNCATE bypasses the audit-log delete guard by design of the test DB only). */
export async function resetDb() {
  const tables = await sql<{ tablename: string }[]>`
    select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations'`;
  await sql.unsafe(`truncate ${tables.map((t) => `"${t.tablename}"`).join(", ")} restart identity cascade`);
  await sql`alter sequence order_number_seq restart with 10001`;
  await sql`insert into settings (key, value) values
    ('shipping', ${sql.json({ flat_rate: 99, free_above: 999 })}),
    ('tax', ${sql.json({ rate: 12, inclusive: true, label: "GST" })}),
    ('payments', ${sql.json({ cod_enabled: true, cod_max_order: 10000, online_enabled: true })})`;
}

let n = 0;
export async function makeCategory(name = `Cat ${++n}`, parentId: number | null = null) {
  const [c] = await sql<{ id: number }[]>`
    insert into categories (name, slug, parent_category_id) values (${name}, ${`cat-${n}-${Date.now()}`}, ${parentId}) returning id`;
  return c.id;
}

export async function makeProduct(opts: {
  categoryId: number;
  price?: string;
  sale?: string | null;
  stock?: number;
  status?: "active" | "inactive" | "draft";
  sizes?: Record<string, number>;
}) {
  const i = ++n;
  const [p] = await sql<{ id: number }[]>`
    insert into products (name, slug, sku, category_id, price, discounted_price, stock_quantity, status)
    values (${`Product ${i}`}, ${`product-${i}`}, ${`SKU-${i}`}, ${opts.categoryId}, ${opts.price ?? "500.00"},
            ${opts.sale ?? null}, ${opts.sizes ? 0 : (opts.stock ?? 10)}, ${opts.status ?? "active"})
    returning id`;
  const variants: Record<string, number> = {};
  for (const [size, stock] of Object.entries(opts.sizes ?? {})) {
    const [v] = await sql<{ id: number }[]>`
      insert into product_variants (product_id, size, sku, stock_quantity) values (${p.id}, ${size}, ${`SKU-${i}-${size}`}, ${stock}) returning id`;
    variants[size] = v.id;
  }
  return { id: p.id, variants };
}

export async function stockOf(productId: number, variantId?: number) {
  if (variantId) {
    const [v] = await sql<{ stock_quantity: number }[]>`select stock_quantity from product_variants where id = ${variantId}`;
    return v.stock_quantity;
  }
  const [p] = await sql<{ stock_quantity: number }[]>`select stock_quantity from products where id = ${productId}`;
  return p.stock_quantity;
}

export const details = (over: Partial<CheckoutDetails> = {}): CheckoutDetails => ({
  name: "Test Buyer",
  email: "buyer@example.com",
  phone: "9876543210",
  address_line: "12 Main Road, Doranda",
  city: "Ranchi",
  state: "Jharkhand",
  postal_code: "834002",
  notes: null,
  payment_method: "cod",
  coupon_code: null,
  save_address: false,
  ...over,
});
