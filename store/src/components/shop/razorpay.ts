"use client";

import { verifyPaymentAction, type RazorpayLaunch } from "@/app/(shop)/_actions/checkout";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: unknown) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

/**
 * Opens Razorpay Checkout. Resolves when the customer pays (and the server has
 * verified the signature) or closes the window. Never trusts the browser alone.
 */
export async function payWithRazorpay(p: RazorpayLaunch): Promise<{ status: "paid" | "dismissed" | "failed"; error?: string }> {
  await loadScript();
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: { status: "paid" | "dismissed" | "failed"; error?: string }) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    const rzp = new window.Razorpay!({
      key: p.key,
      order_id: p.razorpayOrderId,
      amount: p.amount,
      currency: "INR",
      name: "Jaypee Sports",
      description: `Order ${p.orderNumber}`,
      image: `${location.origin}/brand/apple-touch-icon.png`,
      prefill: { name: p.name, email: p.email, contact: p.phone },
      theme: { color: "#0c0c0e" },
      handler: async (response: RazorpayResponse) => {
        const result = await verifyPaymentAction(response);
        done(result.ok ? { status: "paid" } : { status: "failed", error: result.error });
      },
      modal: { ondismiss: () => done({ status: "dismissed" }) },
    });
    rzp.on("payment.failed", () => {
      // Razorpay keeps the window open so the customer can retry; nothing to do here.
    });
    rzp.open();
  });
}
