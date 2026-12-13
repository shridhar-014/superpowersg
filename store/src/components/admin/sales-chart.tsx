"use client";

import { useState } from "react";

export type SalesDay = { date: string; label: string; revenue: number; orders: number };

const inr = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
const compact = (paise: number) =>
  "₹" + new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(paise / 100);

function niceMax(v: number) {
  if (v <= 0) return 100000; // ₹1,000 empty-state scale
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}

/**
 * Single-series column chart: daily revenue. Order counts live in the tooltip
 * and the table view (never a second axis). Bars are the hover/focus targets.
 */
export default function SalesChart({ days }: { days: SalesDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...days.map((d) => d.revenue)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const total = days.reduce((s, d) => s + d.revenue, 0);
  const orders = days.reduce((s, d) => s + d.orders, 0);
  const H = 200;

  return (
    <figure className="m-0">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <span>
          <span className="block text-sm font-semibold">Revenue, last 14 days</span>
          <span className="text-xs text-muted">Excludes cancelled, refunded and unpaid online orders</span>
        </span>
        <span className="text-sm">
          <strong className="text-lg">{inr(total)}</strong> <span className="text-muted">from {orders} order{orders === 1 ? "" : "s"}</span>
        </span>
      </figcaption>

      <div className="relative flex gap-2" style={{ height: H + 28 }}>
        {/* y-axis labels */}
        <div className="relative w-12 shrink-0 text-right text-[11px] text-muted" style={{ height: H }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: H - (t / max) * H }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* hairline grid */}
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px bg-line" style={{ top: H - (t / max) * H }} aria-hidden="true" />
          ))}
          <ol className="relative flex h-full items-stretch" style={{ height: H }} aria-label="Daily revenue">
            {days.map((d, i) => {
              const h = d.revenue > 0 ? Math.max(3, (d.revenue / max) * H) : 0;
              const isActive = active === i;
              return (
                <li key={d.date} className="relative flex flex-1 justify-center">
                  <button
                    type="button"
                    className="group relative flex h-full w-full items-end justify-center outline-none"
                    onPointerEnter={() => setActive(i)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    aria-label={`${d.label}: ${inr(d.revenue)} from ${d.orders} order${d.orders === 1 ? "" : "s"}`}
                  >
                    <span
                      className={`block w-full max-w-6 rounded-t-[4px] transition-colors ${isActive ? "bg-ember-deep" : "bg-ember"} group-focus-visible:ring-2 group-focus-visible:ring-ink`}
                      style={{ height: h }}
                    />
                  </button>
                  {isActive && (
                    <div
                      role="tooltip"
                      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg ${
                        i > days.length / 2 ? "right-1/2" : "left-1/2"
                      }`}
                      style={{ bottom: Math.min(h + 10, H - 40) }}
                    >
                      <strong className="block text-sm">{inr(d.revenue)}</strong>
                      <span className="text-white/70">
                        {d.label} · {d.orders} order{d.orders === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}
                  <span className="absolute -bottom-6 text-[11px] text-muted" aria-hidden="true">
                    {i % 2 === (days.length - 1) % 2 ? d.label : ""}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">View as table</summary>
        <table className="table mt-2">
          <thead>
            <tr>
              <th>Date</th>
              <th className="text-right">Orders</th>
              <th className="text-right">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{d.label}</td>
                <td className="text-right">{d.orders}</td>
                <td className="text-right">{inr(d.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
