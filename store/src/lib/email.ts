import "server-only";
import { env } from "./env";
import { formatINR, type Paise } from "./money";
import { siteUrl } from "./site";

// Optional transactional email through Resend's HTTP API. With no RESEND_API_KEY
// configured this is a no-op, so the store works without an email provider.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function emailConfigured() {
  const e = env();
  return Boolean(e.RESEND_API_KEY && e.EMAIL_FROM);
}

async function send(to: string, subject: string, html: string) {
  const e = env();
  if (!e.RESEND_API_KEY || !e.EMAIL_FROM || !to) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to: [to], subject, html }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error(`[email] send failed: ${res.status}`);
  } catch (err) {
    console.error("[email] send failed", err);
  }
}

type OrderMail = { orderNumber: string; accessToken: string; name: string; email: string; total: Paise; paymentMethod: "cod" | "online" };

/** Customer confirmation plus a store notification. Never throws. */
export async function sendOrderEmails(o: OrderMail) {
  const link = `${siteUrl()}/order/${encodeURIComponent(o.orderNumber)}?t=${encodeURIComponent(o.accessToken)}`;
  const pay = o.paymentMethod === "cod" ? "Cash on Delivery" : "Paid online";
  await send(
    o.email,
    `Order ${o.orderNumber} received – Jaypee Sports`,
    `<p>Hi ${esc(o.name)},</p><p>Thank you for your order <b>${esc(o.orderNumber)}</b> of <b>${formatINR(o.total)}</b> (${pay}).</p>
     <p>You can view and track it here: <a href="${link}">${esc(link)}</a></p><p>— Jaypee Sports</p>`,
  );
  const notify = env().ORDER_NOTIFY_EMAIL;
  if (notify) {
    await send(
      notify,
      `New order ${o.orderNumber} – ${formatINR(o.total)} (${pay})`,
      `<p>New order <b>${esc(o.orderNumber)}</b> from ${esc(o.name)} for ${formatINR(o.total)} (${pay}).</p>
       <p><a href="${siteUrl()}/admin/orders">Open the admin panel</a></p>`,
    );
  }
}

export async function sendStatusEmail(o: { orderNumber: string; accessToken: string; name: string; email: string; status: string; tracking?: string | null }) {
  const link = `${siteUrl()}/order/${encodeURIComponent(o.orderNumber)}?t=${encodeURIComponent(o.accessToken)}`;
  await send(
    o.email,
    `Order ${o.orderNumber} is ${o.status} – Jaypee Sports`,
    `<p>Hi ${esc(o.name)},</p><p>Your order <b>${esc(o.orderNumber)}</b> is now <b>${esc(o.status)}</b>.</p>
     ${o.tracking ? `<p>Tracking: ${esc(o.tracking)}</p>` : ""}<p><a href="${link}">View your order</a></p><p>— Jaypee Sports</p>`,
  );
}
