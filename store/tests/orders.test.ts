import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CheckoutError, cancelOwnOrder, changeOrderStatus, markOrderPaid, placeOrder, releaseUnpaidOrders } from "@/lib/orders";
import { details, makeCategory, makeProduct, resetDb, sql, stockOf } from "./helpers";

beforeEach(resetDb);
afterAll(() => sql.end());

const cod = (lines: { productId: number; variantId?: number | null; quantity: number }[], over = {}, userId: number | null = null) =>
  placeOrder({
    lines: lines.map((l) => ({ variantId: null, ...l })),
    details: details(over),
    userId,
    onlinePaymentsAvailable: true,
  });

describe("placeOrder", () => {
  it("creates order, items, payment, history and reduces stock with an inventory log", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, price: "600.00", sale: "450.00", stock: 5 });
    const order = await cod([{ productId: p.id, quantity: 2 }]);

    expect(order.orderNumber).toMatch(/^JPS\d{4}-10001$/);
    expect(await stockOf(p.id)).toBe(3);

    const [o] = await sql`select * from orders where id = ${order.id}`;
    expect(o.subtotal).toBe("900.00"); // sale price used, not MRP
    expect(o.shipping_charge).toBe("99.00");
    expect(o.total_amount).toBe("999.00");
    expect(o.payment_status).toBe("cod");
    expect(o.order_status).toBe("pending");

    const items = await sql`select * from order_items where order_id = ${order.id}`;
    expect(items).toHaveLength(1);
    expect(items[0].unit_price).toBe("450.00");
    expect(items[0].total_price).toBe("900.00");

    const [log] = await sql`select * from inventory_logs where order_id = ${order.id}`;
    expect(log.quantity_changed).toBe(-2);
    expect(log.stock_after).toBe(3);
    expect(log.movement_type).toBe("sale");

    const [pay] = await sql`select * from payments where order_id = ${order.id}`;
    expect(pay.amount).toBe("999.00");
    const [{ sold_count }] = await sql`select sold_count from products where id = ${p.id}`;
    expect(sold_count).toBe(2);
  });

  it("refuses to sell more than is in stock and leaves stock untouched", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, stock: 1 });
    await expect(cod([{ productId: p.id, quantity: 2 }])).rejects.toThrow(/Only 1 left/);
    expect(await stockOf(p.id)).toBe(1);
    const [{ n }] = await sql`select count(*)::int as n from orders`;
    expect(n).toBe(0);
  });

  it("never oversells under concurrent checkouts", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, stock: 3 });
    const attempts = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) => cod([{ productId: p.id, quantity: 1 }], { email: `b${i}@example.com` })),
    );
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(3);
    expect(await stockOf(p.id)).toBe(0);
  });

  it("requires a variant for sized products and decrements that variant only", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, sizes: { M: 2, L: 4 } });
    expect(await stockOf(p.id)).toBe(6); // product stock mirrors variant total
    await expect(cod([{ productId: p.id, quantity: 1 }])).rejects.toThrow(/choose a size/i);
    await cod([{ productId: p.id, variantId: p.variants.L, quantity: 3 }]);
    expect(await stockOf(p.id, p.variants.L)).toBe(1);
    expect(await stockOf(p.id, p.variants.M)).toBe(2);
    expect(await stockOf(p.id)).toBe(3);
  });

  it("rejects inactive products and empty carts", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, status: "inactive" });
    await expect(cod([{ productId: p.id, quantity: 1 }])).rejects.toBeInstanceOf(CheckoutError);
    await expect(cod([])).rejects.toThrow(/empty/);
  });

  it("applies a valid coupon, counts its use, and rejects an invalid one", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, price: "1000.00", stock: 10 });
    await sql`insert into coupons (code, discount_type, discount_value, max_discount, usage_limit)
              values ('TEAM10', 'percentage', 10, 150, 1)`;
    const o = await cod([{ productId: p.id, quantity: 2 }], { coupon_code: "team10" });
    const [row] = await sql`select discount, total_amount, coupon_code from orders where id = ${o.id}`;
    expect(row.discount).toBe("150.00");
    expect(row.total_amount).toBe("1850.00");
    expect(row.coupon_code).toBe("TEAM10");
    // usage limit of 1 is now reached
    await expect(cod([{ productId: p.id, quantity: 1 }], { coupon_code: "TEAM10" })).rejects.toThrow(/usage limit/);
    await expect(cod([{ productId: p.id, quantity: 1 }], { coupon_code: "NOPE" })).rejects.toThrow(/not valid/);
  });

  it("respects COD switch and COD order limit from settings", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, price: "6000.00", stock: 10 });
    await expect(cod([{ productId: p.id, quantity: 2 }])).rejects.toThrow(/up to ₹10000/);
    await sql`update settings set value = value || '{"cod_enabled": false}' where key = 'payments'`;
    await expect(cod([{ productId: p.id, quantity: 1 }])).rejects.toThrow(/unavailable/);
  });

  it("refuses online payment when Razorpay is not configured", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat });
    await expect(
      placeOrder({ lines: [{ productId: p.id, variantId: null, quantity: 1 }], details: details({ payment_method: "online" }), userId: null, onlinePaymentsAvailable: false }),
    ).rejects.toThrow(/Online payment is currently unavailable/);
  });

  it("links orders to a registered user's customer record and saves the address", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat });
    const [u] = await sql`insert into users (name, email, password_hash) values ('Asha', 'asha@example.com', 'scrypt$x') returning id`;
    await cod([{ productId: p.id, quantity: 1 }], { save_address: true }, u.id);
    await cod([{ productId: p.id, quantity: 1 }], { save_address: true }, u.id);
    const customers = await sql`select * from customers where user_id = ${u.id}`;
    expect(customers).toHaveLength(1);
    const addresses = await sql`select * from addresses where customer_id = ${customers[0].id}`;
    expect(addresses).toHaveLength(1); // duplicate address not saved twice
    expect(addresses[0].is_default).toBe(true);
  });
});

describe("order lifecycle", () => {
  it("cancelling restocks exactly once and releases the coupon", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, stock: 5 });
    await sql`insert into coupons (code, discount_type, discount_value) values ('FLAT50', 'fixed', 50)`;
    const o = await cod([{ productId: p.id, quantity: 2 }], { coupon_code: "FLAT50" });
    expect(await stockOf(p.id)).toBe(3);

    await changeOrderStatus({ orderId: o.id, to: "cancelled", actorUserId: null, note: "test" });
    expect(await stockOf(p.id)).toBe(5);
    const [c] = await sql`select used_count from coupons where code = 'FLAT50'`;
    expect(c.used_count).toBe(0);

    // cancelled → refunded must not restock a second time
    await changeOrderStatus({ orderId: o.id, to: "refunded", actorUserId: null });
    expect(await stockOf(p.id)).toBe(5);
    const [row] = await sql`select order_status, stock_restored from orders where id = ${o.id}`;
    expect(row).toEqual({ order_status: "refunded", stock_restored: true });
  });

  it("enforces valid status transitions and records history", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat });
    const o = await cod([{ productId: p.id, quantity: 1 }]);
    await expect(changeOrderStatus({ orderId: o.id, to: "delivered", actorUserId: null })).rejects.toThrow(/cannot be marked/);
    await changeOrderStatus({ orderId: o.id, to: "confirmed", actorUserId: null });
    await changeOrderStatus({
      orderId: o.id, to: "shipped", actorUserId: null,
      tracking: { courier_name: "India Post", tracking_number: "EE123456789IN", tracking_url: null },
    });
    await changeOrderStatus({ orderId: o.id, to: "delivered", actorUserId: null });
    const [row] = await sql`select order_status, payment_status, tracking_number from orders where id = ${o.id}`;
    expect(row).toEqual({ order_status: "delivered", payment_status: "paid", tracking_number: "EE123456789IN" });
    const hist = await sql`select to_status from order_status_history where order_id = ${o.id} order by id`;
    expect(hist.map((h) => h.to_status)).toEqual(["pending", "confirmed", "shipped", "delivered"]);
  });

  it("refund after delivery restocks as a return", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, stock: 4 });
    const o = await cod([{ productId: p.id, quantity: 1 }]);
    await changeOrderStatus({ orderId: o.id, to: "confirmed", actorUserId: null });
    await changeOrderStatus({ orderId: o.id, to: "shipped", actorUserId: null });
    await changeOrderStatus({ orderId: o.id, to: "delivered", actorUserId: null });
    expect(await stockOf(p.id)).toBe(3);
    await changeOrderStatus({ orderId: o.id, to: "refunded", actorUserId: null, restock: true });
    expect(await stockOf(p.id)).toBe(4);
    const [log] = await sql`select movement_type from inventory_logs where order_id = ${o.id} order by id desc limit 1`;
    expect(log.movement_type).toBe("return");
  });

  it("customers may cancel only their own, not-yet-processed orders", async () => {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat });
    const [u1] = await sql`insert into users (name, email, password_hash) values ('A', 'a@example.com', 'scrypt$x') returning id`;
    const [u2] = await sql`insert into users (name, email, password_hash) values ('B', 'b@example.com', 'scrypt$x') returning id`;
    const o = await cod([{ productId: p.id, quantity: 1 }], {}, u1.id);
    await expect(cancelOwnOrder(o.id, u2.id)).rejects.toThrow(/not found/);
    await changeOrderStatus({ orderId: o.id, to: "processing", actorUserId: null });
    await expect(cancelOwnOrder(o.id, u1.id)).rejects.toThrow(/already being processed/);
  });
});

describe("online payments", () => {
  async function onlineOrder(stock = 5) {
    const cat = await makeCategory();
    const p = await makeProduct({ categoryId: cat, price: "1200.00", stock });
    const o = await placeOrder({
      lines: [{ productId: p.id, variantId: null, quantity: 1 }],
      details: details({ payment_method: "online" }),
      userId: null,
      onlinePaymentsAvailable: true,
    });
    await sql`update payments set provider_order_id = ${"order_TEST" + o.id} where order_id = ${o.id}`;
    return { o, p };
  }

  it("marks paid idempotently and confirms the order", async () => {
    const { o } = await onlineOrder();
    const first = await markOrderPaid({ providerOrderId: "order_TEST" + o.id, paymentId: "pay_1", amountPaise: 120000, source: "test" });
    const again = await markOrderPaid({ providerOrderId: "order_TEST" + o.id, paymentId: "pay_1", amountPaise: 120000, source: "webhook" });
    expect(first.alreadyPaid).toBe(false);
    expect(again.alreadyPaid).toBe(true);
    const [row] = await sql`select order_status, payment_status from orders where id = ${o.id}`;
    expect(row).toEqual({ order_status: "confirmed", payment_status: "paid" });
  });

  it("rejects a payment whose amount does not match", async () => {
    const { o } = await onlineOrder();
    await expect(markOrderPaid({ providerOrderId: "order_TEST" + o.id, paymentId: "pay_2", amountPaise: 100, source: "test" })).rejects.toThrow(/does not match/);
  });

  it("releases stock of unpaid orders after the timeout, but never touches paid ones", async () => {
    const { o, p } = await onlineOrder(5);
    const { o: paid, p: p2 } = await onlineOrder(5);
    await markOrderPaid({ providerOrderId: "order_TEST" + paid.id, paymentId: "pay_3", source: "test" });
    await sql`update orders set created_at = now() - interval '2 hours'`;
    expect(await releaseUnpaidOrders(30)).toBe(1);
    expect(await stockOf(p.id)).toBe(5);
    expect(await stockOf(p2.id)).toBe(4);
    const [row] = await sql`select order_status, payment_status from orders where id = ${o.id}`;
    expect(row).toEqual({ order_status: "cancelled", payment_status: "failed" });
  });
});
