import { describe, expect, it } from "vitest";
import { addressSchema, checkoutSchema, couponSchema, productSchema, registerSchema } from "@/lib/validation";

// These mirror what a browser actually submits: unticked checkboxes are absent,
// empty inputs are "" and everything is a string.

const product = {
  name: "Pro Kabaddi Mat",
  sku: "jps-kb-1",
  brand: "Jaypee Sports",
  category_id: "5",
  subcategory_id: "",
  price: "2500",
  discounted_price: "1999",
  stock_quantity: "5",
  low_stock_threshold: "5",
  short_description: "",
  description: "",
  status: "active",
  slug: "",
  meta_title: "",
  meta_description: "",
};

describe("productSchema", () => {
  it("accepts a form with unticked checkboxes (keys absent)", () => {
    const r = productSchema.safeParse(product);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.is_featured).toBe(false);
      expect(r.data.is_bestseller).toBe(false);
      expect(r.data.sku).toBe("JPS-KB-1");
      expect(r.data.subcategory_id).toBeNull();
      expect(r.data.short_description).toBeNull();
    }
  });
  it("reads ticked checkboxes", () => {
    const r = productSchema.safeParse({ ...product, is_featured: "on" });
    expect(r.success && r.data.is_featured).toBe(true);
  });
  it("rejects a sale price above the MRP", () => {
    const r = productSchema.safeParse({ ...product, discounted_price: "3000" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["discounted_price"]);
  });
  it("rejects SKUs with spaces or symbols", () => {
    expect(productSchema.safeParse({ ...product, sku: "JPS 1;drop" }).success).toBe(false);
  });
});

describe("customer forms", () => {
  it("normalises Indian phone numbers and rejects bad ones", () => {
    const ok = registerSchema.safeParse({ name: "Asha", email: "ASHA@Example.com", phone: "+91 98765-43210", password: "goodpass1" });
    expect(ok.success && ok.data.phone).toBe("9876543210");
    expect(ok.success && ok.data.email).toBe("asha@example.com");
    expect(registerSchema.safeParse({ name: "Asha", email: "a@b.co", phone: "12345", password: "goodpass1" }).success).toBe(false);
  });
  it("requires a strong-enough password", () => {
    expect(registerSchema.safeParse({ name: "Asha", email: "a@b.co", phone: "9876543210", password: "password" }).success).toBe(false);
  });
  it("accepts an address without the default box ticked", () => {
    const r = addressSchema.safeParse({ label: "", full_name: "Asha", phone: "9876543210", address_line: "12 Main Road", city: "Ranchi", state: "Jharkhand", postal_code: "834001" });
    expect(r.success && r.data.is_default).toBe(false);
  });
  it("validates checkout PIN, state and payment method", () => {
    const base = { name: "Asha", email: "a@b.co", phone: "9876543210", address_line: "12 Main Road", city: "Ranchi", state: "Jharkhand", postal_code: "834001", payment_method: "cod" };
    expect(checkoutSchema.safeParse(base).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, postal_code: "034001" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, state: "Atlantis" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, payment_method: "free" }).success).toBe(false);
  });
});

describe("couponSchema", () => {
  it("parses dates as Indian time and an unticked status box", () => {
    const r = couponSchema.safeParse({ code: "diwali25", discount_type: "percentage", discount_value: "25", min_order_amount: "0", max_discount: "", usage_limit: "", starts_at: "", expiry_date: "2026-11-01", status: "active" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.code).toBe("DIWALI25");
      expect((r.data.expiry_date as Date).toISOString()).toBe("2026-11-01T18:29:59.000Z");
    }
  });
});
