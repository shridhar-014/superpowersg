"use client";

import { changePassword, saveAddress, updateProfile } from "@/app/(shop)/_actions/account";
import { Field, FieldError, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";
import { INDIAN_STATES } from "@/lib/validation";

export function ProfileForm({ name, email, phone }: { name: string; email: string; phone: string }) {
  const { state, pending, onSubmit } = useActionForm(updateProfile);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <Field label="Full name" name="name" defaultValue={name} required autoComplete="name" state={state} />
      <Field label="Mobile number" name="phone" defaultValue={phone} required type="tel" autoComplete="tel" state={state} />
      <Field label="Email" name="email_display" defaultValue={email} disabled state={state} hint="Contact us to change your email." className="sm:col-span-2" />
      <div><SubmitButton pending={pending}>Save profile</SubmitButton></div>
    </form>
  );
}

export function PasswordForm() {
  const { state, pending, onSubmit } = useActionForm(changePassword);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required state={state} className="sm:col-span-2" />
      <Field label="New password" name="password" type="password" autoComplete="new-password" required state={state} hint="At least 8 characters, with a letter and a number." />
      <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required state={state} />
      <div><SubmitButton pending={pending}>Change password</SubmitButton></div>
    </form>
  );
}

type Address = { id: number; label: string | null; full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string; is_default: boolean };

export function AddressForm({ address }: { address?: Address }) {
  const { state, pending, onSubmit } = useActionForm(saveAddress);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {address && <input type="hidden" name="id" value={address.id} />}
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <Field label="Label (optional)" name="label" placeholder="Home, Office…" defaultValue={address?.label ?? ""} maxLength={30} state={state} />
      <Field label="Full name" name="full_name" defaultValue={address?.full_name} required autoComplete="name" state={state} />
      <Field label="Mobile number" name="phone" defaultValue={address?.phone} required type="tel" autoComplete="tel" state={state} />
      <Field label="PIN code" name="postal_code" defaultValue={address?.postal_code} required inputMode="numeric" maxLength={6} autoComplete="postal-code" state={state} />
      <label className="label sm:col-span-2">
        <span>Address <span className="text-ember">*</span></span>
        <textarea name="address_line" className="textarea" rows={2} required defaultValue={address?.address_line} autoComplete="street-address" />
        <FieldError state={state} name="address_line" />
      </label>
      <Field label="City" name="city" defaultValue={address?.city} required autoComplete="address-level2" state={state} />
      <label className="label">
        <span>State <span className="text-ember">*</span></span>
        <select name="state" className="select" defaultValue={address?.state ?? "Jharkhand"}>
          {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <FieldError state={state} name="state" />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="is_default" defaultChecked={address?.is_default} className="size-4 accent-ink" /> Use as my default address
      </label>
      <div><SubmitButton pending={pending}>{address ? "Save address" : "Add address"}</SubmitButton></div>
    </form>
  );
}
