"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { rateLimit } from "@/lib/auth/rate-limit";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { emailField, phoneField } from "@/lib/validation";
import type { ActionState } from "@/components/ui/form";

export async function subscribeNewsletter(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const limit = await rateLimit(`newsletter:${ip}`, 10, 60 * 60);
  if (!limit.ok) return { message: "Too many attempts. Please try again later." };
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Thanks! You're on the list." }; // honeypot
  const parsed = emailField.safeParse(fd.get("email"));
  if (!parsed.success) return { message: "Enter a valid email address.", errors: { email: "Invalid email." } };
  await sql`insert into newsletter_subscribers (email) values (${parsed.data})
            on conflict (lower(email)) do update set status = 'subscribed'`;
  return { ok: true, message: "Thanks! You're on the list." };
}

const trackSchema = z.object({
  order_number: z.string().trim().toUpperCase().regex(/^JPS\d{4}-\d{1,10}$/, "Enter your order number, e.g. JPS2612-10001."),
  contact: z.string().trim().min(5, "Enter the phone number or email used for the order.").max(254),
});

export async function trackOrder(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const limit = await rateLimit(`track:${ip}`, 12, 15 * 60);
  if (!limit.ok) return { message: "Too many lookups. Please wait a few minutes." };
  const parsed = trackSchema.safeParse({ order_number: fd.get("order_number"), contact: fd.get("contact") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { message: issue.message, errors: { [String(issue.path[0])]: issue.message } };
  }
  const { order_number, contact } = parsed.data;
  const phone = phoneField.safeParse(contact);
  const email = emailField.safeParse(contact);
  if (!phone.success && !email.success) return { message: "Enter the phone number or email used for the order.", errors: { contact: "Invalid phone or email." } };
  const [o] = await sql<{ access_token: string }[]>`
    select access_token from orders
     where order_number = ${order_number}
       and (${phone.success ? phone.data : null}::text = shipping_phone or lower(shipping_email) = ${email.success ? email.data : null}::text)`;
  if (!o) return { message: "We couldn't find an order with those details. Check the order number and contact used at checkout." };
  redirect(`/order/${encodeURIComponent(order_number)}?t=${encodeURIComponent(o.access_token)}`);
}
