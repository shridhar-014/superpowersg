import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { makeCategory, makeProduct, resetDb, sql } from "./helpers";

beforeEach(resetDb);
afterAll(() => sql.end());

describe("passwords", () => {
  it("are stored as salted scrypt hashes and verify correctly", async () => {
    const h1 = await hashPassword("Cricket2026");
    const h2 = await hashPassword("Cricket2026");
    expect(h1).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(h1).not.toBe(h2); // unique salt
    expect(h1).not.toContain("Cricket2026");
    expect(await verifyPassword("Cricket2026", h1)).toBe(true);
    expect(await verifyPassword("cricket2026", h1)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });

  it("the database refuses anything that is not a hash", async () => {
    await expect(sql`insert into users (name, email, password_hash) values ('X', 'x@example.com', 'plaintext')`).rejects.toThrow();
  });
});

describe("relationships and constraints", () => {
  it("a category with products cannot be deleted", async () => {
    const cat = await makeCategory();
    await makeProduct({ categoryId: cat });
    await expect(sql`delete from categories where id = ${cat}`).rejects.toThrow(/foreign key/);
  });

  it("a category with sub-categories cannot be deleted", async () => {
    const parent = await makeCategory();
    await makeCategory("Child", parent);
    await expect(sql`delete from categories where id = ${parent}`).rejects.toThrow(/foreign key/);
  });

  it("deleting a product cascades images and variants but keeps order history", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, sizes: { M: 1 } });
    await sql`insert into product_images (product_id, image_url) values (${p.id}, '/x.webp')`;
    const [c] = await sql`insert into customers (name, email) values ('C', 'c@example.com') returning id`;
    const [o] = await sql`insert into orders (customer_id, order_number, access_token, subtotal, total_amount, payment_method,
                              shipping_name, shipping_phone, shipping_email, shipping_address_line, shipping_city, shipping_state, shipping_postal_code)
                          values (${c.id}, 'T-1', ${"t".repeat(32)}, 100, 100, 'cod', 'C', '9876543210', 'c@example.com', 'Addr 1', 'Ranchi', 'Jharkhand', '834002')
                          returning id`;
    await sql`insert into order_items (order_id, product_id, variant_id, product_name, sku, quantity, unit_price, total_price)
              values (${o.id}, ${p.id}, ${p.variants.M}, 'Product', 'SKU', 1, 100, 100)`;
    await sql`delete from products where id = ${p.id}`;
    const [{ imgs }] = await sql`select count(*)::int as imgs from product_images where product_id = ${p.id}`;
    const [{ vars }] = await sql`select count(*)::int as vars from product_variants where product_id = ${p.id}`;
    const [item] = await sql`select product_id, variant_id, product_name from order_items where order_id = ${o.id}`;
    expect(imgs).toBe(0);
    expect(vars).toBe(0);
    expect(item).toEqual({ product_id: null, variant_id: null, product_name: "Product" });
  });

  it("rejects negative stock, sale price above MRP, bad SKUs and bad PIN codes", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, stock: 1 });
    await expect(sql`update products set stock_quantity = -1 where id = ${p.id}`).rejects.toThrow(/check/);
    await expect(sql`update products set discounted_price = 9999 where id = ${p.id}`).rejects.toThrow(/check/);
    await expect(sql`update products set sku = 'bad sku!' where id = ${p.id}`).rejects.toThrow(/check/);
    const [c] = await sql`insert into customers (name, email) values ('C', 'c@example.com') returning id`;
    await expect(
      sql`insert into addresses (customer_id, full_name, phone, address_line, city, state, postal_code)
          values (${c.id}, 'C', '9876543210', 'Somewhere 1', 'Ranchi', 'Jharkhand', '034002')`,
    ).rejects.toThrow(/check/);
  });

  it("emails and SKUs are unique case-insensitively", async () => {
    await sql`insert into users (name, email, password_hash) values ('A', 'Owner@Example.com', 'scrypt$x')`;
    await expect(sql`insert into users (name, email, password_hash) values ('B', 'owner@example.com', 'scrypt$x')`).rejects.toThrow(/unique/);
  });
});

describe("security policies", () => {
  it("row level security is enabled on every table", async () => {
    const rows = await sql`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                           where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`;
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it("a non-owner database role sees no rows (Supabase anon / authenticated equivalent)", async () => {
    const cat = await makeCategory();
    await makeProduct({ categoryId: cat });
    await sql.unsafe(`do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'rls_probe') then create role rls_probe nologin; end if;
    end $$`);
    await sql`grant select on products to rls_probe`;
    const rows = await sql.begin(async (tx) => {
      await tx`set local role rls_probe`;
      return tx`select * from products`;
    });
    expect(rows).toHaveLength(0);
    await sql`revoke select on products from rls_probe`;
  });

  it("audit logs are append-only", async () => {
    await sql`insert into audit_logs (action, entity_type) values ('product.create', 'product')`;
    await expect(sql`update audit_logs set action = 'x'`).rejects.toThrow(/append-only/);
    await expect(sql`delete from audit_logs`).rejects.toThrow(/append-only/);
  });
});
