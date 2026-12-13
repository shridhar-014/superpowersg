"use client";

import { useState } from "react";
import { updateOrder } from "@/app/admin/_actions/orders";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

const LABELS: Record<string, string> = {
  pending: "Pending", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped",
  delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded",
};

export default function OrderUpdateForm({
  order,
  allowed,
}: {
  order: { id: number; order_status: string; courier_name: string | null; tracking_number: string | null; tracking_url: string | null; stock_restored: boolean; payment_status: string };
  allowed: string[];
}) {
  const { state, pending, onSubmit } = useActionForm(updateOrder);
  const [status, setStatus] = useState(order.order_status);
  const destructive = status === "cancelled" || status === "refunded";

  return (
    <form
      onSubmit={(e) => {
        if (destructive && status !== order.order_status &&
          !window.confirm(status === "cancelled"
            ? "Cancel this order? Items will be returned to stock." + (order.payment_status === "paid" ? " Remember to refund the customer's online payment from your Razorpay dashboard." : "")
            : "Mark this order as refunded?" + (order.payment_status === "paid" ? " Make sure you have issued the refund in Razorpay." : ""))) {
          e.preventDefault();
          return;
        }
        onSubmit(e);
      }}
      className="grid gap-4"
    >
      <input type="hidden" name="id" value={order.id} />
      <FormMessage state={state} />
      <Field label="Order status" name="status" state={state}>
        <select name="status" className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value={order.order_status}>{LABELS[order.order_status]} (current)</option>
          {allowed.map((s) => (
            <option key={s} value={s}>
              → {LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      {status === "refunded" && !order.stock_restored && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="restock" defaultChecked className="size-4 accent-ink" /> Return the items to stock
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Courier" name="courier_name" defaultValue={order.courier_name ?? ""} state={state} placeholder="e.g. Delhivery, India Post" maxLength={80} />
        <Field label="Tracking number" name="tracking_number" defaultValue={order.tracking_number ?? ""} state={state} maxLength={80} />
      </div>
      <Field label="Tracking link" name="tracking_url" type="url" defaultValue={order.tracking_url ?? ""} state={state} placeholder="https://…" />
      <Field label="Note for the order history" name="note" state={state} maxLength={500} placeholder="Optional" />
      <SubmitButton className={`btn ${destructive && status !== order.order_status ? "btn-danger" : "btn-primary"}`} pending={pending} pendingText="Updating…">
        {status === order.order_status ? "Save tracking details" : `Mark as ${LABELS[status].toLowerCase()}`}
      </SubmitButton>
    </form>
  );
}
