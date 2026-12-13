"use client";

import type { ReactNode } from "react";
import { saveSettings } from "@/app/admin/_actions/settings";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import type { Settings } from "@/lib/settings";

function Section({ group, title, description, children }: { group: keyof Settings; title: string; description?: string; children: (state: ReturnType<typeof useActionForm>["state"]) => ReactNode }) {
  const { state, pending, onSubmit } = useActionForm(saveSettings);
  return (
    <form onSubmit={onSubmit} className="card grid content-start gap-4 p-5" noValidate>
      <input type="hidden" name="group" value={group} />
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <FormMessage state={state} />
      {children(state)}
      <SubmitButton className="btn btn-primary justify-self-start" pending={pending} pendingText="Saving…">Save</SubmitButton>
    </form>
  );
}

const Check = ({ name, label, checked }: { name: string; label: string; checked: boolean }) => (
  <label className="flex items-center gap-3 text-sm font-medium">
    <input type="checkbox" name={name} defaultChecked={checked} className="size-4 accent-ink" /> {label}
  </label>
);

export default function SettingsForms({ settings, razorpayReady }: { settings: Settings; razorpayReady: boolean }) {
  const s = settings;
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Section group="store" title="Store details" description="Shown in the header, footer, invoices and contact links.">
        {(st) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Store name" name="name" required defaultValue={s.store.name} state={st} />
              <Field label="Tagline" name="tagline" defaultValue={s.store.tagline} state={st} />
              <Field label="Contact email" name="email" type="email" defaultValue={s.store.email} state={st} />
              <Field label="Phone" name="phone" defaultValue={s.store.phone} state={st} />
              <Field label="WhatsApp number" name="whatsapp" defaultValue={s.store.whatsapp} state={st} hint="With country code, digits only: 919155142770" />
              <Field label="GSTIN" name="gstin" defaultValue={s.store.gstin} state={st} />
            </div>
            <Field label="Address" name="address" defaultValue={s.store.address} state={st} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Facebook URL" name="facebook" defaultValue={s.store.facebook} state={st} />
              <Field label="Instagram URL" name="instagram" defaultValue={s.store.instagram} state={st} />
              <Field label="YouTube URL" name="youtube" defaultValue={s.store.youtube} state={st} />
            </div>
          </>
        )}
      </Section>

      <div className="grid content-start gap-6">
        <Section group="shipping" title="Shipping" description="Flat delivery charge, free above a cart value.">
          {(st) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Delivery charge (₹)" name="flat_rate" inputMode="decimal" defaultValue={s.shipping.flat_rate} state={st} />
              <Field label="Free delivery above (₹)" name="free_above" inputMode="decimal" defaultValue={s.shipping.free_above} state={st} hint="0 = never free" />
            </div>
          )}
        </Section>
        <Section group="tax" title="Tax" description="Most Indian retail prices include GST. Check the rate with your accountant.">
          {(st) => (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tax rate (%)" name="rate" inputMode="decimal" defaultValue={s.tax.rate} state={st} />
                <Field label="Label" name="label" defaultValue={s.tax.label} state={st} />
              </div>
              <Check name="inclusive" label="Product prices already include tax" checked={s.tax.inclusive} />
            </>
          )}
        </Section>
        <Section group="payments" title="Payments">
          {(st) => (
            <>
              <Check name="cod_enabled" label="Offer Cash on Delivery" checked={s.payments.cod_enabled} />
              <Field label="COD only for orders up to (₹)" name="cod_max_order" inputMode="decimal" defaultValue={s.payments.cod_max_order} state={st} hint="0 = no limit" />
              <Check name="online_enabled" label="Offer online payment (UPI, cards, netbanking via Razorpay)" checked={s.payments.online_enabled} />
              <p className={`rounded-xl px-3 py-2 text-sm ${razorpayReady ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>
                {razorpayReady
                  ? "Razorpay keys are configured on the server."
                  : "Razorpay keys are not configured yet, so customers only see Cash on Delivery. Your developer adds the keys as server environment variables — never paste them here."}
              </p>
            </>
          )}
        </Section>
        <Section group="announcement" title="Announcement bar" description="A one-line message across the top of every shop page.">
          {(st) => (
            <>
              <Check name="enabled" label="Show the announcement bar" checked={s.announcement.enabled} />
              <Field label="Message" name="text" defaultValue={s.announcement.text} state={st} maxLength={160} />
            </>
          )}
        </Section>
      </div>
    </div>
  );
}
