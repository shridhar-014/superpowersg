"use client";

import { adminLogin } from "../_actions/auth";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export default function LoginForm() {
  const { state, pending, onSubmit } = useActionForm(adminLogin);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="username" required state={state} autoFocus />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required state={state} />
      <SubmitButton className="btn btn-ember w-full" pending={pending} pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
