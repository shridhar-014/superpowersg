"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { rateLimit } from "@/lib/auth/rate-limit";
import { getCustomer } from "@/lib/auth/dal";
import { readCart, writeCart, writeCoupon } from "@/lib/cart";
import { sql } from "@/lib/db";
import { sendOrderEmails } from "@/lib/email";
import { toPaise } from "@/lib/money";
import { changeOrderStatus, CheckoutError, markOrderPaid, placeOrder, releaseUnpaidOrders, tokensMatch } from "@/lib/orders";
import { createRazorpayOrder, fetchRazorpayPayment, razorpayConfigured, razorpayKeyId, verifyPaymentSignature } from "@/lib/razorpay";
import { clientIp } from "@/lib/request";
import { checkoutSchema, fieldErrors, formToObject } from "@/lib/validation";
import type { ActionState } from "@/components/ui/form";

export type RazorpayLaunch = {
  key: string;
  razorpayOrderId: string;
  amount: number;
  orderNumber: string;
  token: string;
  name: string;
  email: string;
  phone: string;
};
export type CheckoutState = (ActionState & { payment?: RazorpayLaunch }) | null;

const orderUrl = (n: string, t: string) => `/order/${encodeURIComponent(n)}?t=${encodeURIComponent(t)}`;

export async function placeOrderAction(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const ip = await clientIp();
  const limit = await rateLimit(`checkout:${ip}`, 15, 10 * 60);
  if (!limit.ok) return { message: "Too many attempts. Please wait a few minutes and try again." };

  const raw = formToObject(fd);
  const parsed = checkoutSchema.safeParse({ ...raw, save_address: fd.get("save_address") ?? undefined });
  if (!parsed.success) return { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };

  const lines = await readCart();
  if (lines.length === 0) return { message: "Your cart is empty." };
  const user = await getCustomer();
  // Free up stock held by abandoned online payments before checking availability.
  await releaseUnpaidOrders(30).catch(() => 0);

  let placed;
  try {
    placed = await placeOrder({ lines, details: parsed.data, userId: user?.userId ?? null, onlinePaymentsAvailable: razorpayConfigured() });
  } catch (err) {
    if (err instanceof CheckoutError) return { message: err.message, errors: err.field ? { [err.field]: err.message } : undefined };
    console.error("[checkout] placeOrder failed", err);
    return { message: "Something went wrong while placing your order. Please try again." };
  }

  // The order now holds the items (and their stock), so the cart is done with.
  await writeCart([]);
  await writeCoupon(null);

  if (placed.paymentMethod === "cod") {
    await sendOrderEmails({ ...placed, name: parsed.data.name, email: parsed.data.email });
    redirect(orderUrl(placed.orderNumber, placed.accessToken));
  }

  const launch = await razorpayLaunchFor(placed.id);
  if (!launch) {
    await changeOrderStatus({ orderId: placed.id, to: "cancelled", actorUserId: null, note: "Could not start online payment", onlyIfUnpaid: true }).catch(() => {});
    return { message: "We couldn't start the online payment. Your cart was not charged — please try again or choose Cash on Delivery." };
  }
  return { ok: true, message: "Opening secure payment…", payment: launch };
}

/** Creates (or reuses) the Razorpay order for an unpaid online order. */
async function razorpayLaunchFor(orderId: number): Promise<RazorpayLaunch | null> {
  const key = razorpayKeyId();
  if (!key || !razorpayConfigured()) return null;
  const [o] = await sql<{ order_number: string; access_token: string; total_amount: string; shipping_name: string; shipping_email: string; shipping_phone: string; payment_id: number; provider_order_id: string | null }[]>`
    select o.order_number, o.access_token, o.total_amount, o.shipping_name, o.shipping_email, o.shipping_phone,
           p.id as payment_id, p.provider_order_id
      from orders o join payments p on p.order_id = o.id
     where o.id = ${orderId} and o.payment_method = 'online' and o.payment_status = 'pending' and o.order_status = 'pending'
     order by p.id desc limit 1`;
  if (!o) return null;
  const amount = toPaise(o.total_amount);
  let rzpId = o.provider_order_id;
  if (!rzpId) {
    try {
      const created = await createRazorpayOrder(amount, o.order_number, { order_number: o.order_number });
      rzpId = created.id;
      await sql`update payments set provider_order_id = ${rzpId} where id = ${o.payment_id} and provider_order_id is null`;
    } catch (err) {
      console.error("[checkout] Razorpay order creation failed", err);
      return null;
    }
  }
  return { key, razorpayOrderId: rzpId, amount, orderNumber: o.order_number, token: o.access_token, name: o.shipping_name, email: o.shipping_email, phone: o.shipping_phone };
}

const accessSchema = z.object({ orderNumber: z.string().max(40), token: z.string().max(64) });

/** "Pay now" on the order page for an unpaid online order. */
export async function resumePaymentAction(input: { orderNumber: string; token: string }): Promise<{ error?: string; payment?: RazorpayLaunch }> {
  const parsed = accessSchema.safeParse(input);
  if (!parsed.success) return { error: "Order not found." };
  const [o] = await sql<{ id: number; access_token: string }[]>`select id, access_token from orders where order_number = ${parsed.data.orderNumber}`;
  if (!o || !tokensMatch(o.access_token, parsed.data.token)) return { error: "Order not found." };
  const launch = await razorpayLaunchFor(o.id);
  return launch ? { payment: launch } : { error: "This order can no longer be paid online. It may have expired — please place it again." };
}

const verifySchema = z.object({
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]+$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
});

/** Called by the browser after Razorpay checkout succeeds. The signature proves Razorpay sent it. */
export async function verifyPaymentAction(input: unknown): Promise<{ ok: boolean; error?: string }> {
  const parsed = verifySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid payment response." };
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  if (!verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return { ok: false, error: "Payment could not be verified. If money was deducted, it will be confirmed automatically or refunded." };
  }
  try {
    const payment = await fetchRazorpayPayment(razorpay_payment_id);
    if (payment.order_id !== razorpay_order_id) return { ok: false, error: "Payment does not belong to this order." };
    // Only captured money counts. "authorized" payments are captured by Razorpay
    // (auto-capture) and confirmed through the webhook a moment later.
    if (payment.status !== "captured") {
      return { ok: false, error: "Your payment is being processed. Your order will update automatically in a few minutes." };
    }
    const result = await markOrderPaid({ providerOrderId: razorpay_order_id, paymentId: razorpay_payment_id, amountPaise: payment.amount, source: "checkout" });
    if (!result.alreadyPaid) {
      const [o] = await sql<{ order_number: string; access_token: string; shipping_name: string; shipping_email: string; total_amount: string }[]>`
        select order_number, access_token, shipping_name, shipping_email, total_amount from orders where id = ${result.orderId}`;
      if (o) await sendOrderEmails({ orderNumber: o.order_number, accessToken: o.access_token, name: o.shipping_name, email: o.shipping_email, total: toPaise(o.total_amount), paymentMethod: "online" });
    }
    return { ok: true };
  } catch (err) {
    console.error("[checkout] payment verification failed", err);
    return { ok: false, error: "We couldn't confirm the payment right now. If money was deducted, your order will be updated automatically." };
  }
}
