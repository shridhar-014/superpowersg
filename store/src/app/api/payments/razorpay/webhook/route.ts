import { CheckoutError, markOrderPaid, markPaymentFailed } from "@/lib/orders";
import { verifyWebhookSignature } from "@/lib/razorpay";

// Razorpay → server notification. This is the source of truth for payments:
// it confirms orders even if the customer closed the browser after paying.
// Configure in Razorpay Dashboard → Webhooks with events payment.captured,
// order.paid and payment.failed, using RAZORPAY_WEBHOOK_SECRET.

type Payload = {
  event: string;
  payload?: {
    payment?: { entity?: { id: string; order_id: string; amount: number; status: string; error_description?: string } };
  };
};

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000) return new Response("Too large", { status: 413 });
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature)) return new Response("Invalid signature", { status: 401 });

  let body: Payload;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const payment = body.payload?.payment?.entity;
  if (!payment?.order_id) return Response.json({ ok: true, ignored: true });

  try {
    if ((body.event === "payment.captured" || body.event === "order.paid") && payment.status === "captured") {
      await markOrderPaid({ providerOrderId: payment.order_id, paymentId: payment.id, amountPaise: payment.amount, source: `webhook:${body.event}` });
    } else if (body.event === "payment.failed") {
      await markPaymentFailed(payment.order_id, payment.error_description ?? "Payment failed");
    }
  } catch (err) {
    console.error("[razorpay webhook]", body.event, err instanceof Error ? err.message : err);
    // Business-rule failures (unknown order, amount mismatch) won't fix themselves:
    // acknowledge so Razorpay stops retrying. Anything else (e.g. DB down) → retry.
    if (err instanceof CheckoutError) return Response.json({ ok: true, ignored: true });
    return new Response("Error", { status: 500 });
  }
  return Response.json({ ok: true });
}
