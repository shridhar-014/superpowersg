"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { placeOrderAction, type CheckoutState } from "@/app/(shop)/_actions/checkout";
import { Field, FieldError, FormMessage, SubmitButton } from "@/components/ui/form";
import { INDIAN_STATES } from "@/lib/validation";
import { payWithRazorpay } from "./razorpay";

type Address = { id: number; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string; is_default: boolean };

export default function CheckoutForm({
  defaults,
  addresses,
  signedIn,
  codAvailable,
  codNote,
  onlineAvailable,
  couponCode,
  totalLabel,
}: {
  defaults: { name: string; email: string; phone: string };
  addresses: Address[];
  signedIn: boolean;
  codAvailable: boolean;
  codNote: string | null;
  onlineAvailable: boolean;
  couponCode: string | null;
  totalLabel: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<CheckoutState>(null);
  const [pending, start] = useTransition();
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const initial = addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
  const [addr, setAddr] = useState<Address | null>(initial);
  const [method, setMethod] = useState<"cod" | "online">(onlineAvailable ? "online" : "cod");

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPayError(null);
    start(async () => {
      // COD orders redirect to the confirmation page from the server.
      const result = await placeOrderAction(null, fd);
      setState(result);
      const p = result?.payment;
      if (!p) return;
      setPaying(true);
      const orderUrl = `/order/${encodeURIComponent(p.orderNumber)}?t=${encodeURIComponent(p.token)}`;
      try {
        const r = await payWithRazorpay(p);
        if (r.status === "failed") setPayError(r.error ?? "Payment failed.");
        router.push(r.status === "paid" ? orderUrl : `${orderUrl}&pay=1`);
      } catch (err) {
        setPayError(err instanceof Error ? err.message : "Payment failed.");
        router.push(`${orderUrl}&pay=1`);
      }
    });
  };

  const busy = pending || paying;
  const err = (k: string) => state?.errors?.[k];

  return (
    <form onSubmit={onSubmit} className="grid gap-8" noValidate>
      <section className="grid gap-4" aria-labelledby="contact-h">
        <h2 id="contact-h" className="text-lg font-bold">Contact</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="name" state={state} required autoComplete="name" defaultValue={addr?.full_name ?? defaults.name} key={`n${addr?.id}`} />
          <Field label="Mobile number" name="phone" state={state} required type="tel" inputMode="tel" autoComplete="tel" defaultValue={addr?.phone ?? defaults.phone} key={`p${addr?.id}`} hint="For delivery updates" />
          <Field label="Email" name="email" state={state} required type="email" autoComplete="email" defaultValue={defaults.email} className="sm:col-span-2" hint="We'll send your order confirmation here" />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="ship-h">
        <h2 id="ship-h" className="text-lg font-bold">Delivery address</h2>
        {addresses.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Saved addresses">
            {addresses.map((a) => (
              <button key={a.id} type="button" onClick={() => setAddr(a)} aria-pressed={addr?.id === a.id}
                className={`rounded-xl border px-3 py-2 text-left text-sm ${addr?.id === a.id ? "border-ink bg-canvas" : "border-line hover:border-ink"}`}>
                <b>{a.label || a.full_name}</b><span className="block text-xs text-muted">{a.city} {a.postal_code}</span>
              </button>
            ))}
            <button type="button" onClick={() => setAddr(null)} aria-pressed={addr === null}
              className={`rounded-xl border px-3 py-2 text-sm ${addr === null ? "border-ink bg-canvas" : "border-line hover:border-ink"}`}>+ New address</button>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2" key={addr?.id ?? "new"}>
          <label className="label sm:col-span-2">
            <span>Address (house no., street, area, landmark) <span className="text-ember">*</span></span>
            <textarea name="address_line" className="textarea" rows={2} required autoComplete="street-address" defaultValue={addr?.address_line ?? ""} aria-invalid={Boolean(err("address_line")) || undefined} />
            <FieldError state={state} name="address_line" />
          </label>
          <Field label="City" name="city" state={state} required autoComplete="address-level2" defaultValue={addr?.city ?? ""} />
          <Field label="PIN code" name="postal_code" state={state} required inputMode="numeric" maxLength={6} autoComplete="postal-code" defaultValue={addr?.postal_code ?? ""} />
          <label className="label sm:col-span-2">
            <span>State <span className="text-ember">*</span></span>
            <select name="state" className="select" required defaultValue={addr?.state ?? "Jharkhand"} autoComplete="address-level1">
              {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <FieldError state={state} name="state" />
          </label>
          <label className="label sm:col-span-2">
            <span>Order notes (optional)</span>
            <textarea name="notes" className="textarea" rows={2} maxLength={500} placeholder="e.g. name/number printing, delivery timing" />
          </label>
          {signedIn && !addr && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="save_address" defaultChecked className="size-4 accent-ink" /> Save this address to my account
            </label>
          )}
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="pay-h">
        <h2 id="pay-h" className="text-lg font-bold">Payment</h2>
        {onlineAvailable && (
          <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${method === "online" ? "border-ink bg-canvas" : "border-line"}`}>
            <input type="radio" name="payment_method" value="online" checked={method === "online"} onChange={() => setMethod("online")} className="mt-1 size-4 accent-ink" />
            <span><b>Pay online</b><span className="block text-sm text-muted">UPI, cards, net banking and wallets via Razorpay (secure)</span></span>
          </label>
        )}
        {codAvailable && (
          <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${method === "cod" ? "border-ink bg-canvas" : "border-line"}`}>
            <input type="radio" name="payment_method" value="cod" checked={method === "cod"} onChange={() => setMethod("cod")} className="mt-1 size-4 accent-ink" />
            <span><b>Cash on Delivery</b><span className="block text-sm text-muted">{codNote ?? "Pay in cash or UPI when your order arrives"}</span></span>
          </label>
        )}
        {!codAvailable && !onlineAvailable && (
          <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">Ordering is temporarily unavailable. Please call or WhatsApp us to place your order.</p>
        )}
        <FieldError state={state} name="payment_method" />
      </section>

      {couponCode && <input type="hidden" name="coupon_code" value={couponCode} />}
      <FieldError state={state} name="coupon_code" />
      <FormMessage state={state?.payment ? null : state} />
      {payError && <p role="alert" className="text-sm font-medium text-ember-deep">{payError}</p>}
      <SubmitButton pending={busy} pendingText={paying ? "Waiting for payment…" : "Placing order…"} className="btn btn-ember !py-4 text-base" disabled={!codAvailable && !onlineAvailable}>
        {method === "online" ? `Pay ${totalLabel}` : `Place order · ${totalLabel}`}
      </SubmitButton>
      <p className="text-center text-xs text-muted">By placing your order you agree to our terms, shipping and returns policies.</p>
    </form>
  );
}
