import { formatINR } from "@/lib/money";
import type { Totals } from "@/lib/pricing";

export function TotalsTable({ totals, taxLabel, taxRate }: { totals: Totals; taxLabel: string; taxRate: number }) {
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(totals.subtotal)}</dd></div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-ok"><dt>Discount{totals.coupon && ` (${totals.coupon.code})`}</dt><dd>−{formatINR(totals.discount)}</dd></div>
      )}
      <div className="flex justify-between"><dt>Shipping</dt><dd>{totals.shipping === 0 ? <span className="font-semibold text-ok">Free</span> : formatINR(totals.shipping)}</dd></div>
      {totals.tax > 0 && !totals.taxInclusive && (
        <div className="flex justify-between"><dt>{taxLabel} ({taxRate}%)</dt><dd>{formatINR(totals.tax)}</dd></div>
      )}
      <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold"><dt>Total</dt><dd>{formatINR(totals.total)}</dd></div>
      {totals.tax > 0 && totals.taxInclusive && (
        <p className="text-xs text-muted">Includes {formatINR(totals.tax)} {taxLabel}</p>
      )}
    </dl>
  );
}
