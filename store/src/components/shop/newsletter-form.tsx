"use client";

import { subscribeNewsletter } from "@/app/(shop)/_actions/misc";
import { FormMessage, SubmitButton, useActionForm } from "@/components/ui/form";

export default function NewsletterForm({ dark = false }: { dark?: boolean }) {
  const { state, pending, onSubmit } = useActionForm(subscribeNewsletter);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate>
      <div className="flex gap-2">
        <label htmlFor={dark ? "nl-email-f" : "nl-email"} className="sr-only">Email address</label>
        <input
          id={dark ? "nl-email-f" : "nl-email"}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className={`input min-w-0 flex-1 ${dark ? "!border-white/15 !bg-white/5 !text-white placeholder:!text-white/40" : ""}`}
        />
        {/* honeypot for bots */}
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <SubmitButton pending={pending} className="btn btn-ember shrink-0">Subscribe</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
