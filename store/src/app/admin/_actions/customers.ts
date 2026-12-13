"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { hashPassword } from "@/lib/auth/password";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { fieldErrors, formToObject, idField, optionalText, passwordField } from "@/lib/validation";

export async function setCustomerActive(fd: FormData) {
  const admin = await requireAdmin();
  const customerId = idField.parse(fd.get("customer_id"));
  const active = fd.get("active") === "true";
  await sql.begin(async (tx) => {
    const [c] = await tx<{ user_id: number | null }[]>`select user_id from customers where id = ${customerId}`;
    if (!c?.user_id) return;
    await tx`update users set is_active = ${active} where id = ${c.user_id} and role = 'customer'`;
    if (!active) await tx`delete from sessions where user_id = ${c.user_id}`;
    await audit(tx, admin, active ? "customer.activate" : "customer.deactivate", "customer", customerId, {}, await clientIp());
  });
  revalidatePath(`/admin/customers/${customerId}`);
}

export async function resetCustomerPassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z.object({ customer_id: idField, password: passwordField }).safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const hash = await hashPassword(parsed.data.password);
  const ok = await sql.begin(async (tx) => {
    const [c] = await tx<{ user_id: number | null }[]>`select user_id from customers where id = ${parsed.data.customer_id}`;
    if (!c?.user_id) return false;
    await tx`update users set password_hash = ${hash} where id = ${c.user_id} and role = 'customer'`;
    await tx`delete from sessions where user_id = ${c.user_id}`;
    await audit(tx, admin, "customer.password_reset", "customer", parsed.data.customer_id, {}, await clientIp());
    return true;
  });
  return ok
    ? { ok: true, message: "Password changed and the customer was signed out everywhere. Share the new password with them privately." }
    : { message: "This customer checked out as a guest and has no account." };
}

export async function saveCustomerNotes(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z.object({ customer_id: idField, notes: optionalText(2000) }).safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Notes are too long." };
  await sql`update customers set notes = ${parsed.data.notes} where id = ${parsed.data.customer_id}`;
  await audit(sql, admin, "customer.notes", "customer", parsed.data.customer_id, {}, await clientIp());
  return { ok: true, message: "Notes saved." };
}
