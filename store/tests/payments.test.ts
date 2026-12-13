import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as cron } from "@/app/api/cron/release-unpaid/route";
import { POST as webhook } from "@/app/api/payments/razorpay/webhook/route";
import { placeOrder } from "@/lib/orders";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { details, makeCategory, makeProduct, resetDb, sql, stockOf } from "./helpers";

// Test-only secrets, set before anything reads the environment.
process.env.RAZORPAY_KEY_ID = "rzp_test_dummykey123";
process.env.RAZORPAY_KEY_SECRET = "test-key-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "test-webhook-secret";
process.env.CRON_SECRET = "test-cron-secret-0123456789";

const sign = (body: string, secret = "test-webhook-secret") => createHmac("sha256", secret).update(body).digest("hex");

function webhookRequest(event: string, entity: Record<string, unknown>, signature?: string) {
  const body = JSON.stringify({ event, payload: { payment: { entity } } });
  return new Request("http://localhost/api/payments/razorpay/webhook", {
    method: "POST",
    headers: { "x-razorpay-signature": signature ?? sign(body), "content-type": "application/json" },
    body,
  });
}

async function onlineOrder(stock = 5) {
  const cat = await makeCategory();
  const { id: productId } = await makeProduct({ categoryId: cat, price: "1200.00", stock });
  const order = await placeOrder({
    lines: [{ productId, variantId: null, quantity: 2 }],
    details: details({ payment_method: "online" }),
    userId: null,
    onlinePaymentsAvailable: true,
  });
  const rzp = `order_T${order.id}${Date.now()}`;
  await sql`update payments set provider_order_id = ${rzp} where order_id = ${order.id}`;
  return { order, productId, rzp };
}

const orderRow = async (id: number) =>
  (await sql<{ order_status: string; payment_status: string }[]>`select order_status, payment_status from orders where id = ${id}`)[0];

describe("Razorpay webhook", () => {
  beforeEach(resetDb);

  it("confirms and marks paid on a correctly signed payment.captured, once", async () => {
    const { order, rzp } = await onlineOrder();
    expect(await orderRow(order.id)).toEqual({ order_status: "pending", payment_status: "pending" });
    const entity = { id: "pay_ABC123", order_id: rzp, amount: order.total, status: "captured" };
    const res = await webhook(webhookRequest("payment.captured", entity));
    expect(res.status).toBe(200);
    expect(await orderRow(order.id)).toEqual({ order_status: "confirmed", payment_status: "paid" });
    // Razorpay retries and also sends order.paid: must stay idempotent.
    await webhook(webhookRequest("order.paid", entity));
    const history = await sql`select 1 from order_status_history where order_id = ${order.id} and to_status = 'confirmed'`;
    expect(history.length).toBe(1);
    const [pay] = await sql<{ transaction_id: string }[]>`select transaction_id from payments where order_id = ${order.id}`;
    expect(pay.transaction_id).toBe("pay_ABC123");
  });

  it("rejects forged or unsigned notifications without touching the order", async () => {
    const { order, rzp } = await onlineOrder();
    const entity = { id: "pay_FAKE", order_id: rzp, amount: order.total, status: "captured" };
    expect((await webhook(webhookRequest("payment.captured", entity, "deadbeef"))).status).toBe(401);
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity } } });
    expect((await webhook(webhookRequest("payment.captured", entity, sign(body, "wrong-secret")))).status).toBe(401);
    expect(await orderRow(order.id)).toEqual({ order_status: "pending", payment_status: "pending" });
  });

  it("ignores a payment whose amount doesn't match the order total", async () => {
    const { order, rzp } = await onlineOrder();
    const res = await webhook(webhookRequest("payment.captured", { id: "pay_LOW", order_id: rzp, amount: 100, status: "captured" }));
    expect(res.status).toBe(200);
    expect(await orderRow(order.id)).toEqual({ order_status: "pending", payment_status: "pending" });
  });

  it("acknowledges payments for unknown orders", async () => {
    const res = await webhook(webhookRequest("payment.captured", { id: "pay_X", order_id: "order_unknown", amount: 100, status: "captured" }));
    expect(res.status).toBe(200);
  });
});

describe("checkout signature", () => {
  it("verifies Razorpay's HMAC(order_id|payment_id) with the key secret", () => {
    const good = createHmac("sha256", "test-key-secret").update("order_1|pay_1").digest("hex");
    expect(verifyPaymentSignature("order_1", "pay_1", good)).toBe(true);
    expect(verifyPaymentSignature("order_1", "pay_2", good)).toBe(false);
    expect(verifyPaymentSignature("order_1", "pay_1", "0".repeat(64))).toBe(false);
  });
});

describe("cleanup job", () => {
  beforeEach(resetDb);

  it("requires the cron secret, then releases stale unpaid orders", async () => {
    const { order, productId } = await onlineOrder(5);
    expect(await stockOf(productId)).toBe(3);
    await sql`update orders set created_at = now() - interval '45 minutes' where id = ${order.id}`;

    expect((await cron(new Request("http://localhost/api/cron/release-unpaid"))).status).toBe(401);
    expect((await cron(new Request("http://localhost/api/cron/release-unpaid", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);

    const ok = await cron(new Request("http://localhost/api/cron/release-unpaid", { headers: { authorization: "Bearer test-cron-secret-0123456789" } }));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, released: 1 });
    expect(await stockOf(productId)).toBe(5);
    expect((await orderRow(order.id)).order_status).toBe("cancelled");
  });
});
