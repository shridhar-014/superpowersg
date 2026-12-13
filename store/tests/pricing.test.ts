import { describe, expect, it } from "vitest";
import { discountPercent, formatINR, toPaise, toRupeeString } from "@/lib/money";
import { checkCoupon, computeTotals, type CouponRow } from "@/lib/pricing";

const settings = { shipping: { flat_rate: 99, free_above: 999 }, tax: { rate: 12, inclusive: true } };

const coupon = (over: Partial<CouponRow> = {}): CouponRow => ({
  id: 1, code: "SAVE10", discount_type: "percentage", discount_value: "10", min_order_amount: "0",
  max_discount: null, usage_limit: null, used_count: 0, starts_at: null, expiry_date: null, status: "active", ...over,
});

describe("money", () => {
  it("converts rupee strings to paise exactly", () => {
    expect(toPaise("499.50")).toBe(49950);
    expect(toPaise("0.1")).toBe(10);
    expect(toPaise(1234)).toBe(123400);
    expect(toRupeeString(49950)).toBe("499.50");
    expect(() => toPaise("12abc")).toThrow();
  });
  it("formats INR and discount percentages", () => {
    expect(formatINR(123400)).toBe("₹1,234");
    expect(formatINR(49950)).toBe("₹499.50");
    expect(discountPercent(100000, 75000)).toBe(25);
    expect(discountPercent(100000, null)).toBe(0);
  });
});

describe("computeTotals", () => {
  it("charges flat shipping below the free threshold and extracts inclusive GST", () => {
    const t = computeTotals(50000, settings);
    expect(t.shipping).toBe(9900);
    expect(t.tax).toBe(Math.round((50000 * 12) / 112));
    expect(t.total).toBe(59900);
  });
  it("gives free shipping at or above the threshold", () => {
    expect(computeTotals(99900, settings).shipping).toBe(0);
  });
  it("adds exclusive tax on top", () => {
    const t = computeTotals(100000, { ...settings, tax: { rate: 18, inclusive: false } });
    expect(t.tax).toBe(18000);
    expect(t.total).toBe(118000);
  });
  it("applies a percentage coupon with a cap", () => {
    const t = computeTotals(500000, settings, coupon({ max_discount: "300" }));
    expect(t.discount).toBe(30000);
    expect(t.coupon?.code).toBe("SAVE10");
  });
  it("applies a fixed coupon but never below zero", () => {
    expect(computeTotals(5000, settings, coupon({ discount_type: "fixed", discount_value: "100" })).discount).toBe(5000);
  });
  it("shipping threshold is measured after discount", () => {
    const t = computeTotals(100000, settings, coupon({ discount_type: "fixed", discount_value: "50" }));
    expect(t.shipping).toBe(9900);
  });
  it("empty cart costs nothing", () => {
    expect(computeTotals(0, settings).total).toBe(0);
  });
});

describe("checkCoupon", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  it("rejects inactive, expired, not-started, exhausted and below-minimum coupons", () => {
    expect(checkCoupon(coupon({ status: "inactive" }), 100000, now).ok).toBe(false);
    expect(checkCoupon(coupon({ expiry_date: new Date("2026-05-01") }), 100000, now).ok).toBe(false);
    expect(checkCoupon(coupon({ starts_at: new Date("2026-07-01") }), 100000, now).ok).toBe(false);
    expect(checkCoupon(coupon({ usage_limit: 5, used_count: 5 }), 100000, now).ok).toBe(false);
    expect(checkCoupon(coupon({ min_order_amount: "1500" }), 100000, now).ok).toBe(false);
    expect(checkCoupon(coupon(), 100000, now)).toEqual({ ok: true, discount: 10000 });
  });
});
