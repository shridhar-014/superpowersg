"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCustomer, requireCustomer, safeNext } from "@/lib/auth/dal";
import { getDummyHash, hashPassword, verifyPassword } from "@/lib/auth/password";
import { clearRateLimit, rateLimit } from "@/lib/auth/rate-limit";
import { createSession, destroySession, revokeUserSessions } from "@/lib/auth/session";
import { sql, type Db } from "@/lib/db";
import { cancelOwnOrder, CheckoutError } from "@/lib/orders";
import { clientIp, userAgent } from "@/lib/request";
import { addressSchema, fieldErrors, formToObject, loginSchema, passwordField, phoneField, registerSchema } from "@/lib/validation";
import type { ActionState } from "@/components/ui/form";

const GENERIC = "Incorrect email or password.";

export async function customerLogin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { message: GENERIC };
  const { email, password } = parsed.data;
  const byIp = await rateLimit(`login:ip:${ip}`, 30, 15 * 60);
  const byEmail = await rateLimit(`login:email:${email}`, 8, 15 * 60);
  if (!byIp.ok || !byEmail.ok) {
    const mins = Math.ceil(Math.max(byIp.retryAfter, byEmail.retryAfter) / 60);
    return { message: `Too many sign-in attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }
  const [user] = await sql<{ id: number; password_hash: string; role: string; is_active: boolean }[]>`
    select id, password_hash, role, is_active from users where lower(email) = ${email}`;
  const valid = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid || user.role !== "customer") return { message: GENERIC };
  if (!user.is_active) return { message: "This account has been disabled. Please contact us." };

  await clearRateLimit(`login:email:${email}`);
  await createSession(user.id, "customer", { ip, userAgent: await userAgent() });
  await sql`update users set last_login_at = now() where id = ${user.id}`;
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function customerRegister(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const limit = await rateLimit(`register:${ip}`, 5, 60 * 60);
  if (!limit.ok) return { message: "Too many accounts created from this network. Please try again later." };
  const parsed = registerSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const { name, email, phone, password } = parsed.data;

  const [taken] = await sql`select 1 from users where lower(email) = ${email}`;
  if (taken) return { message: "An account with this email already exists. Please sign in instead.", errors: { email: "Already registered." } };

  const hash = await hashPassword(password);
  let userId: number;
  try {
    userId = await sql.begin(async (tx) => {
      const [u] = await tx<{ id: number }[]>`
        insert into users (name, email, phone, password_hash, role) values (${name}, ${email}, ${phone}, ${hash}, 'customer') returning id`;
      // Guest orders placed with this email are NOT attached automatically: the
      // email isn't verified, so that would let anyone read someone else's orders.
      await tx`insert into customers (user_id, name, email, phone) values (${u.id}, ${name}, ${email}, ${phone})`;
      return u.id;
    });
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return { message: "An account with this email already exists. Please sign in instead." };
    throw err;
  }
  await createSession(userId, "customer", { ip, userAgent: await userAgent() });
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function customerLogout() {
  await destroySession("customer");
  redirect("/");
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  phone: phoneField,
});

export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer("/account");
  const parsed = profileSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };
  await sql.begin(async (tx) => {
    await tx`update users set name = ${parsed.data.name}, phone = ${parsed.data.phone} where id = ${user.userId}`;
    await tx`update customers set name = ${parsed.data.name}, phone = ${parsed.data.phone} where user_id = ${user.userId}`;
  });
  revalidatePath("/account");
  return { ok: true, message: "Profile saved." };
}

const passwordSchema = z
  .object({ current: z.string().min(1, "Enter your current password.").max(200), password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });

export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer("/account");
  const limit = await rateLimit(`password:${user.userId}`, 5, 15 * 60);
  if (!limit.ok) return { message: "Too many attempts. Please try again later." };
  const parsed = passwordSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const [row] = await sql<{ password_hash: string }[]>`select password_hash from users where id = ${user.userId}`;
  if (!row || !(await verifyPassword(parsed.data.current, row.password_hash))) {
    return { message: "Your current password is incorrect.", errors: { current: "Incorrect password." } };
  }
  await sql`update users set password_hash = ${await hashPassword(parsed.data.password)} where id = ${user.userId}`;
  await revokeUserSessions(user.userId, "customer"); // sign out other devices
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

async function customerIdFor(db: Db, userId: number): Promise<number> {
  const [c] = await db<{ id: number }[]>`select id from customers where user_id = ${userId}`;
  if (c) return c.id;
  const [u] = await db<{ name: string; email: string; phone: string | null }[]>`select name, email, phone from users where id = ${userId}`;
  const [created] = await db<{ id: number }[]>`insert into customers (user_id, name, email, phone) values (${userId}, ${u.name}, ${u.email}, ${u.phone}) returning id`;
  return created.id;
}

export async function saveAddress(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer("/account/addresses");
  const parsed = addressSchema.safeParse({ ...formToObject(fd), is_default: fd.get("is_default") ?? undefined });
  if (!parsed.success) return { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const a = parsed.data;
  const id = Number(fd.get("id")) || null;
  const result = await sql.begin(async (tx) => {
    const customerId = await customerIdFor(tx, user.userId);
    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from addresses where customer_id = ${customerId}`;
    if (!id && n >= 10) return "You can save up to 10 addresses.";
    const makeDefault = a.is_default || n === 0;
    if (makeDefault) await tx`update addresses set is_default = false where customer_id = ${customerId} and is_default`;
    const values = { label: a.label, full_name: a.full_name, phone: a.phone, address_line: a.address_line, city: a.city, state: a.state, postal_code: a.postal_code };
    if (id) {
      const updated = await tx`update addresses set ${tx(values)}, is_default = ${makeDefault} or is_default
                                where id = ${id} and customer_id = ${customerId} returning id`;
      if (updated.length === 0) return "Address not found.";
    } else {
      await tx`insert into addresses ${tx({ ...values, customer_id: customerId, is_default: makeDefault })}`;
    }
    return null;
  });
  if (result) return { message: result };
  revalidatePath("/account/addresses");
  redirect("/account/addresses?saved=1");
}

export async function deleteAddress(fd: FormData) {
  const user = await requireCustomer("/account/addresses");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await sql.begin(async (tx) => {
    const customerId = await customerIdFor(tx, user.userId);
    const [gone] = await tx<{ is_default: boolean }[]>`delete from addresses where id = ${id} and customer_id = ${customerId} returning is_default`;
    if (gone?.is_default) {
      await tx`update addresses set is_default = true
                where id = (select id from addresses where customer_id = ${customerId} order by updated_at desc limit 1)`;
    }
  });
  revalidatePath("/account/addresses");
}

export async function setDefaultAddress(fd: FormData) {
  const user = await requireCustomer("/account/addresses");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await sql.begin(async (tx) => {
    const customerId = await customerIdFor(tx, user.userId);
    const [own] = await tx`select 1 from addresses where id = ${id} and customer_id = ${customerId}`;
    if (!own) return;
    await tx`update addresses set is_default = false where customer_id = ${customerId} and is_default`;
    await tx`update addresses set is_default = true where id = ${id}`;
  });
  revalidatePath("/account/addresses");
}

/** Adds or removes a wishlist item. Guests are sent to sign in first. */
export async function toggleWishlist(fd: FormData) {
  const productId = Number(fd.get("product_id"));
  const back = safeNext(String(fd.get("back") ?? ""), "/account/wishlist");
  const user = await getCustomer();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!Number.isInteger(productId) || productId <= 0) return;
  const removed = await sql`delete from wishlists where user_id = ${user.userId} and product_id = ${productId} returning 1`;
  if (removed.length === 0) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from wishlists where user_id = ${user.userId}`;
    if (n < 200) {
      await sql`insert into wishlists (user_id, product_id)
                select ${user.userId}, id from products where id = ${productId} and status = 'active'
                on conflict do nothing`;
    }
  }
  revalidatePath(back);
  revalidatePath("/account/wishlist");
}

export async function cancelMyOrder(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireCustomer("/account/orders");
  const id = Number(fd.get("order_id"));
  if (!Number.isInteger(id) || id <= 0) return { message: "Order not found." };
  try {
    await cancelOwnOrder(id, user.userId);
  } catch (err) {
    if (err instanceof CheckoutError) return { message: err.message };
    throw err;
  }
  revalidatePath("/account/orders");
  return { ok: true, message: "Your order has been cancelled." };
}
