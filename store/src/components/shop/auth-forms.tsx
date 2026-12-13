"use client";

import Link from "next/link";
import { customerLogin, customerRegister } from "@/app/(shop)/_actions/account";
import { trackOrder } from "@/app/(shop)/_actions/misc";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export function LoginForm({ next }: { next: string }) {
  const { state, pending, onSubmit } = useActionForm(customerLogin);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required state={state} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required state={state} />
      <SubmitButton pending={pending} pendingText="Signing in…" className="btn btn-primary !py-3">Sign in</SubmitButton>
      <p className="text-center text-sm text-muted">
        New here? <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline">Create an account</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const { state, pending, onSubmit } = useActionForm(customerRegister);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field label="Full name" name="name" autoComplete="name" required state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required state={state} />
      <Field label="Mobile number" name="phone" type="tel" inputMode="tel" autoComplete="tel" required state={state} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} state={state} hint="At least 8 characters, with a letter and a number." />
      <SubmitButton pending={pending} pendingText="Creating account…" className="btn btn-primary !py-3">Create account</SubmitButton>
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline">Sign in</Link>
      </p>
    </form>
  );
}

export function TrackForm() {
  const { state, pending, onSubmit } = useActionForm(trackOrder);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Order number" name="order_number" placeholder="JPS2612-10001" required state={state} autoCapitalize="characters" />
      <Field label="Phone or email used at checkout" name="contact" required state={state} />
      <SubmitButton pending={pending} pendingText="Looking up…" className="btn btn-primary !py-3">Track order</SubmitButton>
    </form>
  );
}
