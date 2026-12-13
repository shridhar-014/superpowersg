import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Pagination, TableSkeleton, formatDate, pageParam, sp } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Audit log" };
const PER_PAGE = 50;

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <>
      <PageHeader title="Audit log" subtitle="A permanent record of admin sign-ins and every change to products, orders, stock, customers and settings. Entries cannot be edited or deleted." />
      <Suspense fallback={<TableSkeleton rows={12} />}>
        <AuditTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AuditTable({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireAdmin();
  const params = await searchParams;
  const area = sp(params.area, 30);
  const page = pageParam(params.page);
  const areas = await sql<{ entity_type: string }[]>`select distinct entity_type from audit_logs order by 1`;
  const rows = await sql<{ id: number; actor_email: string | null; action: string; entity_type: string; entity_id: string | null; details: Record<string, unknown>; ip: string | null; created_at: Date; total: number }[]>`
    select id, actor_email, action, entity_type, entity_id, details, ip, created_at, count(*) over ()::int as total
      from audit_logs where true ${area ? sql`and entity_type = ${area}` : sql``}
     order by created_at desc, id desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`;
  const total = rows[0]?.total ?? 0;
  return (
    <div className="grid gap-4">
      <form className="flex flex-wrap gap-2">
        <select name="area" defaultValue={area ?? ""} className="select !w-auto" aria-label="Filter by area">
          <option value="">Everything</option>
          {areas.map((a) => <option key={a.entity_type} value={a.entity_type} className="capitalize">{a.entity_type}</option>)}
        </select>
        <button className="btn btn-primary">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="table min-w-[820px]">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Item</th><th>Details</th><th>IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-muted">{formatDate(r.created_at, true)}</td>
                <td>{r.actor_email ?? "—"}</td>
                <td><code className={`text-xs ${r.action.includes("failed") || r.action.includes("blocked") || r.action.includes("delete") ? "text-ember-deep" : ""}`}>{r.action}</code></td>
                <td className="text-muted">{r.entity_type}{r.entity_id && ` #${r.entity_id}`}</td>
                <td className="max-w-[360px]"><code className="line-clamp-2 break-all text-xs text-muted">{Object.keys(r.details).length ? JSON.stringify(r.details) : ""}</code></td>
                <td className="text-xs text-muted">{r.ip}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="text-center text-muted">Nothing logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/admin/audit" params={{ area }} />
    </div>
  );
}
