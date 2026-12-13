// Pure pricing rules shared by the cart, checkout and tests. Everything in paise.
import { toPaise, type Paise } from "./money";

export type PricingSettings = {
  shipping: { flat_rate: number; free_above: number };
  tax: { rate: number; inclusive: boolean };
};

export type CouponRow = {
  id: number;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: string;
  min_order_amount: string;
  max_discount: string | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: Date | null;
  expiry_date: Date | null;
  status: "active" | "inactive";
};

export type Totals = {
  subtotal: Paise;
  discount: Paise;
  shipping: Paise;
  tax: Paise;
  total: Paise;
  taxInclusive: boolean;
  coupon: { id: number; code: string } | null;
  couponError: string | null;
};

/** Effective selling price of a product or variant, in paise. */
export function unitPrice(p: { price: string; discounted_price: string | null }, variantPrice?: string | null): Paise {
  if (variantPrice) return toPaise(variantPrice);
  return p.discounted_price ? toPaise(p.discounted_price) : toPaise(p.price);
}

export function checkCoupon(c: CouponRow | null, subtotal: Paise, now = new Date()): { ok: true; discount: Paise } | { ok: false; error: string } {
  if (!c || c.status !== "active") return { ok: false, error: "This coupon code is not valid." };
  if (c.starts_at && now < c.starts_at) return { ok: false, error: "This coupon is not active yet." };
  if (c.expiry_date && now > c.expiry_date) return { ok: false, error: "This coupon has expired." };
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) return { ok: false, error: "This coupon has reached its usage limit." };
  const min = toPaise(c.min_order_amount);
  if (subtotal < min) return { ok: false, error: `Add items worth ₹${(min - subtotal) / 100} more to use this coupon.` };

  let discount =
    c.discount_type === "percentage"
      ? Math.floor((subtotal * Number(c.discount_value)) / 100)
      : toPaise(c.discount_value);
  if (c.max_discount) discount = Math.min(discount, toPaise(c.max_discount));
  discount = Math.max(0, Math.min(discount, subtotal));
  return { ok: true, discount };
}

export function computeTotals(subtotal: Paise, settings: PricingSettings, coupon: CouponRow | null = null, now = new Date()): Totals {
  let discount = 0;
  let couponError: string | null = null;
  let applied: Totals["coupon"] = null;
  if (coupon !== null) {
    const res = checkCoupon(coupon, subtotal, now);
    if (res.ok) {
      discount = res.discount;
      applied = { id: coupon.id, code: coupon.code };
    } else couponError = res.error;
  }

  const goods = subtotal - discount;
  const freeAbove = Math.round(settings.shipping.free_above * 100);
  const flat = Math.round(settings.shipping.flat_rate * 100);
  const shipping = subtotal === 0 || (freeAbove > 0 && goods >= freeAbove) ? 0 : flat;

  const rate = settings.tax.rate;
  const inclusive = settings.tax.inclusive;
  const tax = rate <= 0 ? 0 : inclusive ? Math.round((goods * rate) / (100 + rate)) : Math.round((goods * rate) / 100);
  const total = goods + shipping + (inclusive ? 0 : tax);

  return { subtotal, discount, shipping, tax, total, taxInclusive: inclusive, coupon: applied, couponError };
}
