import Link from "next/link";
import type { ReactNode } from "react";

const ORDER_TONES: Record<string, string> = {
  pending: "badge-warn",
  confirmed: "badge-ink",
  processing: "badge-ink",
  shipped: "badge-ink",
  delivered: "badge-ok",
  cancelled: "badge-danger",
  refunded: "badge",
  paid: "badge-ok",
  cod: "badge-warn",
  failed: "badge-danger",
  active: "badge-ok",
  inactive: "badge",
  draft: "badge-warn",
};

const LABELS: Record<string, string> = { cod: "Pay on delivery" };

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${ORDER_TONES[status] ?? ""} capitalize`}>{LABELS[status] ?? status}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Server-rendered pagination that preserves the current query string. */
export function Pagination({
  page,
  pages,
  basePath,
  params,
}: {
  page: number;
  pages: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages])).filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link className="btn btn-ghost btn-sm" href={href(page - 1)} rel="prev">
          ← Prev
        </Link>
      ) : null}
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - nums[i - 1] > 1 && <span className="text-muted">…</span>}
          {n === page ? (
            <span aria-current="page" className="btn btn-primary btn-sm">
              {n}
            </span>
          ) : (
            <Link className="btn btn-ghost btn-sm" href={href(n)}>
              {n}
            </Link>
          )}
        </span>
      ))}
      {page < pages ? (
        <Link className="btn btn-ghost btn-sm" href={href(page + 1)} rel="next">
          Next →
        </Link>
      ) : null}
    </nav>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card space-y-3 p-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function formatDate(d: Date | string, withTime = false) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  }).format(new Date(d));
}

/** Reads a single string search param safely. */
export function sp(value: string | string[] | undefined, max = 100): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v ? v.slice(0, max) : undefined;
}

export function pageParam(value: string | string[] | undefined): number {
  const n = Number(sp(value));
  return Number.isInteger(n) && n > 0 && n < 10000 ? n : 1;
}
