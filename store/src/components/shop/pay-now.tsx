"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { resumePaymentAction } from "@/app/(shop)/_actions/checkout";
import { Spinner } from "@/components/ui/form";
import { payWithRazorpay } from "./razorpay";

export default function PayNow({ orderNumber, token }: { orderNumber: string; token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-2">
      <button
        type="button"
        className="btn btn-ember"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            try {
              const r = await resumePaymentAction({ orderNumber, token });
              if (!r.payment) return setError(r.error ?? "Payment unavailable.");
              const result = await payWithRazorpay(r.payment);
              if (result.status === "failed") setError(result.error ?? "Payment failed.");
              router.refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Payment failed.");
            }
          })
        }
      >
        {pending && <Spinner />} Pay now
      </button>
      {error && <p role="alert" className="text-sm font-medium text-ember-deep">{error}</p>}
    </div>
  );
}
