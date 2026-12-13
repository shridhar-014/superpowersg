import { discountPercent, formatINR, toPaise } from "@/lib/money";

export function Price({ price, sale, size = "md" }: { price: string; sale: string | null; size?: "md" | "lg" }) {
  const mrp = toPaise(price);
  const now = sale ? toPaise(sale) : mrp;
  const off = discountPercent(mrp, sale ? now : null);
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${size === "lg" ? "text-2xl" : "text-base"}`}>
      <span className="font-bold">{formatINR(now)}</span>
      {off > 0 && (
        <>
          <s className={`${size === "lg" ? "text-base" : "text-xs"} text-muted`} aria-label={`MRP ${formatINR(mrp)}`}>{formatINR(mrp)}</s>
          <span className={`${size === "lg" ? "text-base" : "text-xs"} font-semibold text-ember-deep`}>{off}% off</span>
        </>
      )}
    </p>
  );
}
