"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { changeOrderStatus, CheckoutError } from "@/lib/orders";
import { clientIp } from "@/lib/request";
import { checkbox, fieldErrors, formToObject, idField, optionalText, ORDER_STATUSES } from "@/lib/validation";

const schema = z.object({
  id: idField,
  status: z.enum(ORDER_STATUSES),
  note: optionalText(500),
  courier_name: optionalText(80),
  tracking_number: optionalText(80),
  tracking_url: optionalText(300).refine((v) => v === null || /^https:\/\/\S+$/.test(v), "Tracking link must start with https://"),
  restock: checkbox,
});

export async function updateOrder(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.status === "shipped" && !d.tracking_number && !d.courier_name)
    return { message: "Add the courier name or tracking number when marking an order as shipped.", errors: { tracking_number: "Required when shipping." } };
  try {
    const res = await changeOrderStatus({
      orderId: d.id,
      to: d.status,
      actorUserId: admin.userId,
      note: d.note,
      restock: d.restock,
      tracking: { courier_name: d.courier_name, tracking_number: d.tracking_number, tracking_url: d.tracking_url },
    });
    await audit(sql, admin, res.changed ? "order.status" : "order.tracking", "order", d.id,
      { from: res.from ?? d.status, to: d.status, note: d.note, tracking: d.tracking_number, restock: d.status === "refunded" ? d.restock : undefined },
      await clientIp());
  } catch (e) {
    if (e instanceof CheckoutError) return { message: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Order updated." };
}
